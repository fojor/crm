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

  it('runAdminCommand rejects an unknown command or a missing Shop id', async () => {
    await expect(runAdminCommand(server.db, ['nuke', shop], 'staging')).resolves.toMatchObject({ ok: false });
    await expect(runAdminCommand(server.db, ['admit'], 'staging')).resolves.toMatchObject({ ok: false });
  });
});
