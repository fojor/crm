import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import { FastifyInstance } from 'fastify';

vi.mock('../../src/services/events', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/services/events')>()),
  publishMessageWrite: vi.fn().mockResolvedValue(undefined),
}));

import { buildServer } from '../../src/server';
import { signJwt } from '../../src/utils/jwt';
import { env } from '../../src/config/env';
import { publishMessageWrite } from '../../src/services/events';
import { sellers, conversations, messages, eq } from '@crm/db';
import { admitShop, revokeShop, seedShop, runAdminCommand } from '../../scripts/autopilot-admin';
import { reachable } from '../helpers/db-reachable';

describe.skipIf(!(await reachable))('autopilot-admin script', () => {
  let server: FastifyInstance;
  const stamp = Date.now();
  const shop = `sell_admin_${stamp}`;
  const originalStage = env.AUTOPILOT_ROLLOUT;
  const readShop = async () => (await server.db.select().from(sellers).where(eq(sellers.id, shop)))[0];
  const shopConversations = () => server.db.select().from(conversations).where(eq(conversations.sellerId, shop));

  beforeAll(async () => {
    server = await buildServer();
    await server.ready();
    await server.db.insert(sellers).values({
      id: shop,
      email: `${shop}@example.test`,
      igAccessToken: 'tok',
      autopilotEnabled: true,
      termsDocUrl: 'https://docs.google.com/document/d/d1/edit',
      termsDocFileId: 'd1',
      termsDocCheckedAt: new Date('2026-10-31T10:00:00.000Z'),
    });
  });

  beforeEach(() => {
    vi.clearAllMocks();
    env.AUTOPILOT_ROLLOUT = 'early_access';
  });

  afterAll(async () => {
    env.AUTOPILOT_ROLLOUT = originalStage;
    await server.db.delete(sellers).where(eq(sellers.id, shop));
    await server.close();
  });

  it('an unknown Shop id → «no such Shop», nothing changed', async () => {
    await expect(admitShop(server.db, `sell_missing_${stamp}`)).resolves.toEqual({ ok: false, message: 'No such Shop' });
    await expect(revokeShop(server.db, `sell_missing_${stamp}`)).resolves.toEqual({ ok: false, message: 'No such Shop' });
    await expect(seedShop(server.db, `sell_missing_${stamp}`, 'staging')).resolves.toEqual({ ok: false, message: 'No such Shop' });
  });

  it('admit sets only the admission flag', async () => {
    await expect(admitShop(server.db, shop)).resolves.toMatchObject({ ok: true });
    expect(await readShop()).toMatchObject({ autopilotAdmitted: true, autopilotEnabled: true, termsDocFileId: 'd1' });
  });

  it('revoke clears only the admission flag; switch and links are kept', async () => {
    await admitShop(server.db, shop);
    await expect(revokeShop(server.db, shop)).resolves.toMatchObject({ ok: true });
    expect(await readShop()).toMatchObject({
      autopilotAdmitted: false,
      autopilotEnabled: true,
      termsDocUrl: 'https://docs.google.com/document/d/d1/edit',
      termsDocFileId: 'd1',
    });
  });

  it.each(['production', 'development'] as const)('seed is refused outside staging (APP_ENV=%s), nothing written', async (appEnv) => {
    await expect(seedShop(server.db, shop, appEnv)).resolves.toEqual({
      ok: false,
      message: 'Refused: seeding runs on staging only (APP_ENV=staging)',
    });
    expect(await shopConversations()).toEqual([]);
    expect(publishMessageWrite).not.toHaveBeenCalled();
  });

  describe('seed on staging', () => {
    const auth = () => ({ authorization: `Bearer ${signJwt({ sellerId: shop, igUserId: 'ig', igUsername: 'shop' })}` });

    beforeAll(async () => {
      await admitShop(server.db, shop);
      env.AUTOPILOT_ROLLOUT = 'early_access';
      await expect(seedShop(server.db, shop, 'staging')).resolves.toMatchObject({ ok: true });
    });

    it('creates one conversation paused SELLER and one NEEDS_PERSON, each with paused_at', async () => {
      const rows = await shopConversations();
      expect(rows.map((r) => r.pauseReason).sort()).toEqual(['NEEDS_PERSON', 'SELLER']);
      for (const r of rows) {
        expect(r.pausedAt).toBeInstanceOf(Date);
        expect(r.customerUsername).toBe('Test User');
      }
    });

    it('is idempotent when run twice', async () => {
      await seedShop(server.db, shop, 'staging');
      expect(await shopConversations()).toHaveLength(2);
    });

    it('publishes the new message and the conversation update for the Shop', async () => {
      await seedShop(server.db, shop, 'staging');
      expect(publishMessageWrite).toHaveBeenCalled();
      for (const [arg] of vi.mocked(publishMessageWrite).mock.calls) {
        expect(arg).toMatchObject({ sellerId: shop, available: true });
      }
    });

    it('AC-15: the chat history returns the seeded AI_AGENT message as ai, beside a seller message', async () => {
      env.AUTOPILOT_ROLLOUT = 'early_access';
      const rows = await shopConversations();
      const senders: string[] = [];
      for (const r of rows) {
        const res = await server.inject({ method: 'GET', url: `/api/conversations/${r.id}/messages`, headers: auth() });
        senders.push(...res.json().data.map((m: any) => m.sender));
        expect(res.json().data.every((m: any) => /^msg_/.test(m.id))).toBe(true);
      }
      expect(senders).toContain('ai');
      expect(senders).toContain('seller');
    });

    it('AC-16 / AC-17: the chat list returns both pause reasons', async () => {
      const res = await server.inject({ method: 'GET', url: '/api/conversations', headers: auth() });
      expect(res.json().data.map((c: any) => c.pauseReason).sort()).toEqual(['needs_person', 'seller']);
    });
  });

  describe('seed <sellerId> <conversationId> on an existing conversation (T23)', () => {
    const mine = `sell_admin_seed_${stamp}`;
    const other = `sell_admin_other_${stamp}`;
    const myConv = `conv_existing_${stamp}`;
    const foreignConv = `conv_foreign_${stamp}`;
    const countConvs = async () => (await server.db.select().from(conversations).where(eq(conversations.sellerId, mine))).length;
    const myMessages = () => server.db.select().from(messages).where(eq(messages.conversationId, myConv));

    beforeAll(async () => {
      for (const id of [mine, other]) {
        await server.db.insert(sellers).values({ id, email: `${id}@example.test`, igAccessToken: 'tok' });
      }
      await server.db.insert(conversations).values({ id: myConv, sellerId: mine, customerIgId: 'c1', customerUsername: 'Real Buyer', lastMessageText: 'Привіт', lastMessageAt: new Date() });
      await server.db.insert(conversations).values({ id: foreignConv, sellerId: other, customerIgId: 'c2', customerUsername: 'Other Buyer', lastMessageText: 'Hi', lastMessageAt: new Date() });
    });

    afterAll(async () => {
      await server.db.delete(sellers).where(eq(sellers.id, mine));
      await server.db.delete(sellers).where(eq(sellers.id, other));
    });

    it('appends one AI_AGENT message, pauses NEEDS_PERSON, publishes for that conversation, creates no conversation', async () => {
      const before = await countConvs();
      await expect((seedShop as any)(server.db, mine, 'staging', myConv)).resolves.toMatchObject({ ok: true });

      const msgs = await myMessages();
      expect(msgs.filter((m) => m.senderType === 'AI_AGENT')).toHaveLength(1);
      expect(msgs).toHaveLength(1);
      const [conv] = await server.db.select().from(conversations).where(eq(conversations.id, myConv));
      expect(conv.pauseReason).toBe('NEEDS_PERSON');
      expect(conv.pausedAt).toBeInstanceOf(Date);
      expect(await countConvs()).toBe(before);

      // publishMessageWrite emits NEW_MESSAGE then CONVERSATION_UPDATED; one call, for this conversation only
      expect(publishMessageWrite).toHaveBeenCalledTimes(1);
      expect(vi.mocked(publishMessageWrite).mock.calls[0][0]).toMatchObject({
        sellerId: mine,
        conversationId: myConv,
        pauseReason: 'NEEDS_PERSON',
        message: { senderType: 'AI_AGENT' },
      });
    });

    it('a conversation id of another Shop fails with a clear error and writes nothing', async () => {
      const res = await (seedShop as any)(server.db, mine, 'staging', foreignConv);
      expect(res.ok).toBe(false);
      expect(res.message).toMatch(/conversation/i);
      expect(await server.db.select().from(messages).where(eq(messages.conversationId, foreignConv))).toEqual([]);
      const [c] = await server.db.select().from(conversations).where(eq(conversations.id, foreignConv));
      expect(c.pauseReason).toBeNull();
      expect(publishMessageWrite).not.toHaveBeenCalled();
    });

    it('an unknown conversation id fails and writes nothing', async () => {
      const res = await (seedShop as any)(server.db, mine, 'staging', `conv_missing_${stamp}`);
      expect(res.ok).toBe(false);
      expect(res.message).toMatch(/conversation/i);
      expect(publishMessageWrite).not.toHaveBeenCalled();
    });

    it('the APP_ENV guard still applies with a conversation id', async () => {
      const msgsBefore = (await myMessages()).length;
      await expect((seedShop as any)(server.db, mine, 'production', myConv)).resolves.toEqual({
        ok: false,
        message: 'Refused: seeding runs on staging only (APP_ENV=staging)',
      });
      expect(await myMessages()).toHaveLength(msgsBefore);
      expect(publishMessageWrite).not.toHaveBeenCalled();
    });

    it('runAdminCommand passes the conversation id through', async () => {
      await expect(runAdminCommand(server.db, ['seed', mine, foreignConv], 'staging')).resolves.toMatchObject({ ok: false });
      expect(publishMessageWrite).not.toHaveBeenCalled();
    });

    it('a publish that never settles does not hang: warns, finishes < 3 s, keeps the DB rows', async () => {
      vi.mocked(publishMessageWrite).mockImplementationOnce(() => new Promise(() => {}));
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const before = (await myMessages()).length;
      const started = Date.now();
      const res = await (seedShop as any)(server.db, mine, 'staging', myConv);
      expect(Date.now() - started).toBeLessThan(3000);
      expect(res.ok).toBe(true);
      expect(warn.mock.calls.flat().join(' ')).toMatch(/live events.*not sent|not sent.*live events/i);
      warn.mockRestore();
      expect(await myMessages()).toHaveLength(before + 1);
    }, 10000);

    it('the existing fixed-id seed also does not hang on a never-settling publish', async () => {
      vi.mocked(publishMessageWrite).mockImplementation(() => new Promise(() => {}));
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const started = Date.now();
      await expect(seedShop(server.db, mine, 'staging')).resolves.toMatchObject({ ok: true });
      expect(Date.now() - started).toBeLessThan(5000);
      warn.mockRestore();
      vi.mocked(publishMessageWrite).mockResolvedValue(undefined);
    }, 15000);
  });

  it('runAdminCommand rejects an unknown command or a missing Shop id', async () => {
    await expect(runAdminCommand(server.db, ['nuke', shop], 'staging')).resolves.toMatchObject({ ok: false });
    await expect(runAdminCommand(server.db, ['admit'], 'staging')).resolves.toMatchObject({ ok: false });
  });
});
