import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildServer } from '../../src/server';
import { reachable } from '../helpers/db-reachable';

describe.skipIf(!(await reachable))('GET /api/health/autopilot', () => {
  let server: FastifyInstance;

  beforeAll(async () => {
    server = await buildServer();
    await server.ready();
  });

  afterAll(async () => {
    await server.close();
  });

  afterEach(() => vi.restoreAllMocks());

  it('is public and returns 200 { status: ok } when the three table reads succeed', async () => {
    const res = await server.inject({ method: 'GET', url: '/api/health/autopilot' });

    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body)).toEqual({ status: 'ok' });
  });

  it('reads sellers, conversations and messages', async () => {
    const select = vi.spyOn(server.db, 'select');

    await server.inject({ method: 'GET', url: '/api/health/autopilot' });

    expect(select).toHaveBeenCalledTimes(3);
  });

  it('returns 503 { status: fail } with no error detail when one table read throws', async () => {
    const realSelect = server.db.select.bind(server.db);
    let calls = 0;
    vi.spyOn(server.db, 'select').mockImplementation(((...args: any[]) => {
      calls += 1;
      if (calls === 2) throw new Error('relation "conversations" does not exist');
      return (realSelect as any)(...args);
    }) as any);

    const res = await server.inject({ method: 'GET', url: '/api/health/autopilot' });

    expect(res.statusCode).toBe(503);
    expect(JSON.parse(res.body)).toEqual({ status: 'fail' });
  });
});
