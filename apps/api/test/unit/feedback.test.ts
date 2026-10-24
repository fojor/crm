import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildServer } from '../../src/server';

describe('Feedback Routes (POST /api/feedback)', () => {
  let server: FastifyInstance;

  beforeAll(async () => {
    server = await buildServer();
    await server.ready();
    if (server.redis) {
      try {
        await server.redis.del('rate:feedback:127.0.0.1');
      } catch {}
    }
  });

  afterAll(async () => {
    if (server.redis) {
      try {
        await server.redis.del('rate:feedback:127.0.0.1');
      } catch {}
    }
    await server.close();
  });

  it('rejects invalid payload without contact', async () => {
    const res = await server.inject({
      method: 'POST',
      url: '/api/feedback',
      payload: {
        type: 'PRO_WAITLIST',
        contact: '',
      },
    });

    expect(res.statusCode).toBe(400);
    const body = JSON.parse(res.body);
    expect(body.message).toContain('Вкажіть контакт');
  });

  it('rejects invalid feedback type', async () => {
    const res = await server.inject({
      method: 'POST',
      url: '/api/feedback',
      payload: {
        type: 'UNKNOWN_TYPE',
        contact: 'test@gmail.com',
      },
    });

    expect(res.statusCode).toBe(400);
  });

  it('successfully creates PRO_WAITLIST entry', async () => {
    const res = await server.inject({
      method: 'POST',
      url: '/api/feedback',
      payload: {
        type: 'PRO_WAITLIST',
        contact: '@myshop_ua',
        shopUrl: 'https://instagram.com/myshop_ua',
        message: 'Хочемо спробувати ШІ-автопілот для Direct',
      },
    });

    expect(res.statusCode).toBe(201);
    const body = JSON.parse(res.body);
    expect(body.success).toBe(true);
    expect(body.id).toMatch(/^fb_/);
    expect(body.message).toContain('списку очікування PRO-тарифу');
  });

  it('successfully creates FEATURE_REQUEST entry', async () => {
    const res = await server.inject({
      method: 'POST',
      url: '/api/feedback',
      payload: {
        type: 'FEATURE_REQUEST',
        contact: 'merchant@test.ua',
        message: 'Було б супер додати інтеграцію з ПРРО Checkbox',
      },
    });

    expect(res.statusCode).toBe(201);
    const body = JSON.parse(res.body);
    expect(body.success).toBe(true);
    expect(body.id).toMatch(/^fb_/);
    expect(body.message).toContain('Дякуємо за ваш відгук');
  });
});
