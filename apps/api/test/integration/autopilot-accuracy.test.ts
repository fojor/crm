import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { FastifyInstance } from 'fastify';
import { createHmac } from 'crypto';
import { buildServer } from '../../src/server';
import { signJwt } from '../../src/utils/jwt';
import { env } from '../../src/config/env';
import { canBotSpeakFor } from '../../src/services/autopilot';
import { sellers, conversations, eq, inArray } from '@crm/db';
import { reachable } from '../helpers/db-reachable';

/** QG-1 — the bot-may-speak accuracy over a Shop with N conversations (spec §6 Accuracy). */
describe.skipIf(!(await reachable))('Autopilot accuracy over N conversations', () => {
  let server: FastifyInstance;
  const stamp = Date.now();
  const shop = `sell_autopilot_acc_${stamp}`;
  const shopIgUserId = `ig_acc_${stamp}`;
  const N = 12;
  const reasons = [null, 'SELLER', 'NEEDS_PERSON'] as const;
  const convs = Array.from({ length: N }, (_, n) => ({
    id: `conv_seller_autopilot_test_${stamp}_${n}`,
    pauseReason: reasons[n % reasons.length],
  }));
  const neverPaused = convs.filter((c) => c.pauseReason === null).map((c) => c.id).sort();
  const originalStage = env.AUTOPILOT_ROLLOUT;
  const auth = { authorization: `Bearer ${signJwt({ sellerId: shop, igUserId: 'ig', igUsername: 'shop' })}` };

  const switchTo = async (enabled: boolean) => {
    const res = await server.inject({ method: 'PUT', url: '/api/seller/autopilot/enabled', headers: auth, payload: { enabled } });
    expect(res.statusCode).toBe(200);
  };
  const allIds = () => [...convs.map((c) => c.id), lateConv];
  const lateConv = `conv_seller_autopilot_test_${stamp}_late`;

  async function decisions() {
    return Promise.all(allIds().map(async (id) => ({ id, decision: await canBotSpeakFor(server.db, shop, id) })));
  }
  async function activeIds() {
    return (await decisions()).filter((d) => d.decision.allowed).map((d) => d.id).sort();
  }
  async function pauseSnapshot() {
    const rows = await server.db
      .select({ id: conversations.id, pauseReason: conversations.pauseReason, pausedAt: conversations.pausedAt })
      .from(conversations)
      .where(inArray(conversations.id, allIds()));
    return rows.sort((a, b) => a.id.localeCompare(b.id));
  }
  const switchValue = async () =>
    (await server.db.select({ v: sellers.autopilotEnabled }).from(sellers).where(eq(sellers.id, shop)))[0].v;

  beforeAll(async () => {
    env.AUTOPILOT_ROLLOUT = 'early_access';
    server = await buildServer();
    await server.ready();
    await server.db
      .insert(sellers)
      .values({ id: shop, email: `${shop}@example.test`, igAccessToken: 'tok', igUserId: shopIgUserId, autopilotAdmitted: true })
      .onConflictDoNothing();
    await server.db
      .insert(conversations)
      .values(
        convs.map((c) => ({
          id: c.id,
          sellerId: shop,
          customerIgId: `cust_${c.id}`,
          pauseReason: c.pauseReason,
          pausedAt: c.pauseReason ? new Date('2026-10-31T09:00:00.000Z') : null,
        })),
      )
      .onConflictDoNothing();
  });

  afterAll(async () => {
    env.AUTOPILOT_ROLLOUT = originalStage;
    await server.db.delete(sellers).where(eq(sellers.id, shop));
    await server.close();
  });

  it('AC-01 / AC-03: on → exactly the never-paused conversations are active, including one created just now', async () => {
    await switchTo(true);
    await server.db.insert(conversations).values({ id: lateConv, sellerId: shop, customerIgId: 'cust_late' });

    expect(await activeIds()).toEqual([...neverPaused, lateConv].sort());
  });

  it('AC-02: off → 0 of N active once the write commits', async () => {
    const pausesBefore = await pauseSnapshot();
    await switchTo(false);

    expect(await activeIds()).toEqual([]);
    for (const { decision } of await decisions()) expect(decision).toEqual({ allowed: false, reason: 'autopilot_off' });
    expect(await pauseSnapshot()).toEqual(pausesBefore);
  });

  it('AC-04: on again → the same set is active and every pause keeps its reason', async () => {
    const pausesBefore = await pauseSnapshot();
    await switchTo(true);

    expect(await activeIds()).toEqual([...neverPaused, lateConv].sort());
    expect(await pauseSnapshot()).toEqual(pausesBefore);
    for (const { id, decision } of await decisions()) {
      const reason = convs.find((c) => c.id === id)?.pauseReason;
      if (reason === 'SELLER') expect(decision).toEqual({ allowed: false, reason: 'paused', pauseReason: 'seller' });
      if (reason === 'NEEDS_PERSON') expect(decision).toEqual({ allowed: false, reason: 'paused', pauseReason: 'needs_person' });
    }
  });

  it('AC-05b: a cleared Instagram token silences the bot; restoring it brings it back without touching the switch', async () => {
    const active = await activeIds();

    await server.db.update(sellers).set({ igAccessToken: null }).where(eq(sellers.id, shop));
    expect(await activeIds()).toEqual([]);
    expect(await switchValue()).toBe(true);

    await server.db.update(sellers).set({ igAccessToken: 'tok_restored' }).where(eq(sellers.id, shop));
    expect(await activeIds()).toEqual(active);
    expect(await switchValue()).toBe(true);
  });

  it('AC-05b: Meta deauthorize webhook silences the bot for every conversation without touching the switch', async () => {
    await server.db.update(sellers).set({ igAccessToken: 'tok' }).where(eq(sellers.id, shop));
    expect((await activeIds()).length).toBeGreaterThan(0);

    const payload = Buffer.from(JSON.stringify({ user_id: shopIgUserId, algorithm: 'HMAC-SHA256' })).toString('base64url');
    const sig = createHmac('sha256', env.META_APP_SECRET ?? '').update(payload).digest('base64url');
    const res = await server.inject({
      method: 'POST',
      url: '/api/webhooks/meta/deauthorize',
      payload: { signed_request: `${sig}.${payload}` },
    });

    expect(res.statusCode).toBe(200);
    expect(await activeIds()).toEqual([]);
    for (const id of allIds()) {
      expect(await canBotSpeakFor(server.db, shop, id)).toMatchObject({ allowed: false });
    }
    expect(await switchValue()).toBe(true);
  });
});
