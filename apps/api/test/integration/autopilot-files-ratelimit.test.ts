import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildServer } from '../../src/server';
import { signJwt } from '../../src/utils/jwt';
import { env } from '../../src/config/env';
import { sellers, eq } from '@crm/db';
import { reachable } from '../helpers/db-reachable';

const DOC_URL = 'https://docs.google.com/document/d/1AbC-dEf_GhIjKlMnOpQrStUvWxYz0123456789/edit';
const SHEET_URL = 'https://docs.google.com/spreadsheets/d/1ZyX-wVu_TsRqPoNmLkJiHgFeDcBa9876543210/edit';
const COULD_NOT_CHECK = 'Не вдалося перевірити файл зараз. Спробуйте ще раз за хвилину';

/** AC-11b on the real path: real route, real checkLinkedFile, real Redis. Only the outbound network is stubbed. */
describe.skipIf(!(await reachable))('Linked file rate limit — real Redis, PUT /api/seller/autopilot/files/{file}', () => {
  let server: FastifyInstance;
  let fetchSpy: ReturnType<typeof vi.spyOn>;
  const shop = `sell_afrl_${Date.now()}`;
  const originalStage = env.AUTOPILOT_ROLLOUT;
  const auth = { authorization: `Bearer ${signJwt({ sellerId: shop, igUserId: 'ig', igUsername: 'shop' })}` };

  const put = (file: string, url: string) =>
    server.inject({ method: 'PUT', url: `/api/seller/autopilot/files/${file}`, headers: auth, payload: { url } });
  const minutes = () => {
    const m = Math.floor(Date.now() / 60_000);
    return [m - 1, m, m + 1];
  };
  const keys = () => minutes().map((m) => `rate:autopilot-link-check:${shop}:${m}`);
  const clearKeys = () => server.redis.del(...keys());
  /** Sum over neighbouring minutes so a minute rollover mid-test cannot flake the count. */
  const counter = async () => (await Promise.all(keys().map((k) => server.redis.get(k)))).reduce((s, v) => s + Number(v ?? 0), 0);

  beforeAll(async () => {
    server = await buildServer();
    await server.ready();
    await server.db.insert(sellers).values({ id: shop, email: `${shop}@test.ua`, igAccessToken: 'tok', autopilotAdmitted: true });
  });

  beforeEach(async () => {
    env.AUTOPILOT_ROLLOUT = 'early_access';
    await clearKeys();
    fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response('ok', { status: 200 }));
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await clearKeys();
  });

  afterAll(async () => {
    env.AUTOPILOT_ROLLOUT = originalStage;
    await server.db.delete(sellers).where(eq(sellers.id, shop));
    await server.close();
  });

  it('AC-11b: 10 saves in a minute succeed; the 11th → 429 with Retry-After and makes no Google call', async () => {
    for (let n = 0; n < 10; n++) expect((await put('terms-doc', DOC_URL)).statusCode).toBe(200);
    expect(fetchSpy).toHaveBeenCalledTimes(10);

    const res = await put('terms-doc', DOC_URL);

    expect(res.statusCode).toBe(429);
    expect(res.json()).toMatchObject({
      code: 'autopilot.cannot_check',
      message: COULD_NOT_CHECK,
      details: { field: 'termsDoc', reason: 'rate_limited' },
    });
    const retryAfter = Number(res.headers['retry-after']);
    expect(retryAfter).toBeGreaterThanOrEqual(1);
    expect(retryAfter).toBeLessThanOrEqual(60);
    expect(fetchSpy).toHaveBeenCalledTimes(10);
  });

  it('AC-11b: changing both links counts as two checks on the Shop counter', async () => {
    fetchSpy.mockImplementation(
      async () => new Response(null, { status: 307, headers: { location: 'https://doc-0g-docs.googleusercontent.com/export/x' } }),
    );

    expect((await put('terms-doc', DOC_URL)).statusCode).toBe(200);
    expect((await put('stock-sheet', SHEET_URL)).statusCode).toBe(200);

    expect(await counter()).toBe(2);
  });

  it('AC-11b: Redis failing → fails closed with the could-not-check-now answer, no Google call', async () => {
    vi.spyOn(server.redis, 'incr').mockRejectedValue(new Error('redis down'));

    const res = await put('terms-doc', DOC_URL);

    expect(res.statusCode).toBe(503);
    expect(res.json()).toMatchObject({
      code: 'autopilot.cannot_check',
      message: COULD_NOT_CHECK,
      details: { field: 'termsDoc', reason: 'upstream_unavailable' },
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
