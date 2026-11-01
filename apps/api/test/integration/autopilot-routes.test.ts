import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildServer } from '../../src/server';
import { signJwt } from '../../src/utils/jwt';
import { env } from '../../src/config/env';
import { sellers, conversations, eq } from '@crm/db';
import { reachable } from '../helpers/db-reachable';

describe.skipIf(!(await reachable))('Autopilot card routes — GET /api/seller/autopilot, PUT /api/seller/autopilot/enabled', () => {
  let server: FastifyInstance;
  const stamp = Date.now();
  const shop = `sell_apr_${stamp}`;
  const otherShop = `sell_apr_other_${stamp}`;
  const ghost = `sell_apr_ghost_${stamp}`;
  const token = (sellerId: string) =>
    signJwt({ sellerId, igUserId: `ig_${sellerId}`, igUsername: 'shop' });
  const checkedAt = new Date('2026-10-31T10:15:00.000Z');
  const originalStage = env.AUTOPILOT_ROLLOUT;

  async function resetShop(values: Partial<typeof sellers.$inferInsert>) {
    await server.db
      .update(sellers)
      .set({
        autopilotEnabled: false,
        autopilotAdmitted: true,
        igAccessToken: 'tok',
        termsDocUrl: 'https://docs.google.com/document/d/doc1/edit',
        termsDocFileId: 'doc1',
        termsDocCheckedAt: checkedAt,
        stockSheetUrl: null,
        stockSheetFileId: null,
        stockSheetCheckedAt: null,
        ...values,
      })
      .where(eq(sellers.id, shop));
  }

  const get = (sellerId = shop) =>
    server.inject({ method: 'GET', url: '/api/seller/autopilot', headers: { authorization: `Bearer ${token(sellerId)}` } });
  const put = (payload: unknown, sellerId = shop) =>
    server.inject({
      method: 'PUT',
      url: '/api/seller/autopilot/enabled',
      headers: { authorization: `Bearer ${token(sellerId)}` },
      payload: payload as any,
    });
  const readShop = async (id = shop) => (await server.db.select().from(sellers).where(eq(sellers.id, id)))[0];

  beforeAll(async () => {
    server = await buildServer();
    await server.ready();
    await server.db.insert(sellers).values([
      { id: shop, email: `${shop}@test.ua` },
      { id: otherShop, email: `${otherShop}@test.ua`, autopilotEnabled: true, autopilotAdmitted: true, igAccessToken: 'tok' },
    ]);
    await server.db.insert(conversations).values({
      id: `conv_apr_${stamp}`,
      sellerId: shop,
      customerIgId: 'cust',
      pauseReason: 'SELLER',
      pausedAt: checkedAt,
    });
  });

  beforeEach(async () => {
    env.AUTOPILOT_ROLLOUT = 'early_access';
    await resetShop({});
  });

  afterAll(async () => {
    env.AUTOPILOT_ROLLOUT = originalStage;
    await server.db.delete(sellers).where(eq(sellers.id, shop));
    await server.db.delete(sellers).where(eq(sellers.id, otherShop));
    await server.close();
  });

  describe('authentication', () => {
    it('GET without a token → 401 auth.unauthorized', async () => {
      const res = await server.inject({ method: 'GET', url: '/api/seller/autopilot' });
      expect(res.statusCode).toBe(401);
      expect(res.json()).toMatchObject({ statusCode: 401, code: 'auth.unauthorized', error: 'Unauthorized' });
    });

    it('PUT without a token → 401 auth.unauthorized', async () => {
      const res = await server.inject({ method: 'PUT', url: '/api/seller/autopilot/enabled', payload: { enabled: true } });
      expect(res.statusCode).toBe(401);
      expect(res.json().code).toBe('auth.unauthorized');
    });

    it('a valid token whose Shop row is gone → 404 seller.not_found', async () => {
      expect((await get(ghost)).json()).toMatchObject({ statusCode: 404, code: 'seller.not_found' });
      expect((await put({ enabled: false }, ghost)).statusCode).toBe(404);
    });
  });

  describe('GET /api/seller/autopilot', () => {
    it('returns the card with Link status derived from the stored link and check time', async () => {
      const res = await get();
      expect(res.statusCode).toBe(200);
      expect(res.json()).toEqual({
        data: {
          available: true,
          enabled: false,
          instagramConnected: true,
          termsDoc: { status: 'readable', url: 'https://docs.google.com/document/d/doc1/edit', checkedAt: checkedAt.toISOString() },
          stockSheet: { status: 'not_linked', url: null, checkedAt: null },
        },
      });
    });

    it('AC-07: stage off → { available: false } and nothing else', async () => {
      env.AUTOPILOT_ROLLOUT = 'off';
      expect((await get()).json()).toEqual({ data: { available: false } });
    });

    it('AC-07: early access and not admitted → { available: false }', async () => {
      await resetShop({ autopilotAdmitted: false });
      expect((await get()).json()).toEqual({ data: { available: false } });
    });

    it('stage all → available without admission', async () => {
      env.AUTOPILOT_ROLLOUT = 'all';
      await resetShop({ autopilotAdmitted: false });
      expect((await get()).json().data.available).toBe(true);
    });

    it('AC-05b: instagramConnected follows the Instagram token', async () => {
      await resetShop({ autopilotEnabled: true, igAccessToken: null });
      expect((await get()).json().data).toMatchObject({ enabled: true, instagramConnected: false });
    });

    it('AC-06: the card is always the signed-in Shop\'s own; a Shop id in the query is ignored', async () => {
      const res = await server.inject({
        method: 'GET',
        url: `/api/seller/autopilot?sellerId=${otherShop}`,
        headers: { authorization: `Bearer ${token(shop)}` },
      });
      expect(res.json().data.enabled).toBe(false);
    });
  });

  describe('PUT /api/seller/autopilot/enabled', () => {
    it('AC-01: turns Autopilot on for the own Shop row and returns the card', async () => {
      const res = await put({ enabled: true });
      expect(res.statusCode).toBe(200);
      expect(res.json().data).toMatchObject({ available: true, enabled: true });
      expect((await readShop()).autopilotEnabled).toBe(true);
    });

    it('AC-02: turns Autopilot off', async () => {
      await resetShop({ autopilotEnabled: true });
      const res = await put({ enabled: false });
      expect(res.json().data.enabled).toBe(false);
      expect((await readShop()).autopilotEnabled).toBe(false);
    });

    it('AC-04: switching never touches a pause', async () => {
      await put({ enabled: true });
      await put({ enabled: false });
      await put({ enabled: true });
      const [conv] = await server.db.select().from(conversations).where(eq(conversations.id, `conv_apr_${stamp}`));
      expect(conv.pauseReason).toBe('SELLER');
      expect(conv.pausedAt).toEqual(checkedAt);
    });

    it('AC-05: turning on with Instagram disconnected → 409 autopilot.instagram_disconnected, switch unchanged', async () => {
      await resetShop({ igAccessToken: null });
      const res = await put({ enabled: true });
      expect(res.statusCode).toBe(409);
      expect(res.json()).toEqual({
        statusCode: 409,
        code: 'autopilot.instagram_disconnected',
        error: 'Conflict',
        message: 'Спочатку підключіть Instagram-акаунт',
      });
      expect((await readShop()).autopilotEnabled).toBe(false);
    });

    it('turning off with Instagram disconnected is allowed', async () => {
      await resetShop({ autopilotEnabled: true, igAccessToken: null });
      expect((await put({ enabled: false })).statusCode).toBe(200);
    });

    it('AC-08: turning on with no file linked is allowed', async () => {
      await resetShop({ termsDocUrl: null, termsDocFileId: null, termsDocCheckedAt: null });
      expect((await put({ enabled: true })).statusCode).toBe(200);
    });

    it('AC-13: a switch save never checks a link again — no Google request, each checked-at time kept', async () => {
      const sheetCheckedAt = new Date('2026-10-30T08:00:00.000Z');
      await resetShop({
        stockSheetUrl: 'https://docs.google.com/spreadsheets/d/sheet1/edit',
        stockSheetFileId: 'sheet1',
        stockSheetCheckedAt: sheetCheckedAt,
      });
      const fetchSpy = vi.spyOn(globalThis, 'fetch');
      try {
        expect((await put({ enabled: true })).statusCode).toBe(200);
        expect((await put({ enabled: false })).statusCode).toBe(200);
        expect(fetchSpy).not.toHaveBeenCalled();
      } finally {
        fetchSpy.mockRestore();
      }
      const row = await readShop();
      expect(row.termsDocCheckedAt).toEqual(checkedAt);
      expect(row.stockSheetCheckedAt).toEqual(sheetCheckedAt);
      expect(row.termsDocFileId).toBe('doc1');
      expect(row.stockSheetFileId).toBe('sheet1');
    });

    it('AC-07: not available → 403 autopilot.not_available, nothing revealed, nothing written', async () => {
      env.AUTOPILOT_ROLLOUT = 'off';
      const res = await put({ enabled: true });
      expect(res.statusCode).toBe(403);
      expect(res.json()).toEqual({
        statusCode: 403,
        code: 'autopilot.not_available',
        error: 'Forbidden',
        message: 'Автопілот недоступний для цього магазину',
      });
      expect((await readShop()).autopilotEnabled).toBe(false);
    });

    it('AC-07: early access and the Shop not admitted → 403 autopilot.not_available, nothing written', async () => {
      env.AUTOPILOT_ROLLOUT = 'early_access';
      await resetShop({ autopilotAdmitted: false, autopilotEnabled: false });
      const res = await put({ enabled: true });
      expect(res.statusCode).toBe(403);
      expect(res.json()).toEqual({
        statusCode: 403,
        code: 'autopilot.not_available',
        error: 'Forbidden',
        message: 'Автопілот недоступний для цього магазину',
      });
      expect((await readShop()).autopilotEnabled).toBe(false);
    });

    it.each([
      [{}],
      [{ enabled: 'yes' }],
      [{ enabled: true, sellerId: 'sell_apr_other' }],
    ])('AC-06: an invalid body (%j) → 400 request.invalid_body', async (payload) => {
      const res = await put(payload);
      expect(res.statusCode).toBe(400);
      expect(res.json()).toMatchObject({ statusCode: 400, code: 'request.invalid_body', error: 'Bad Request' });
    });

    it('AC-06: another Shop\'s switch cannot be changed', async () => {
      await put({ enabled: false, sellerId: otherShop });
      await put({ enabled: false });
      expect((await readShop(otherShop)).autopilotEnabled).toBe(true);
    });
  });
});
