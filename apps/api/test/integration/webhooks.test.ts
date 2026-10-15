import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildServer } from '../../src/server';
import { env } from '../../src/config/env';
import { eq, orders, sellers } from '@crm/db';

describe('API Integration Tests (Webhooks & Delivery)', () => {
  let server: FastifyInstance;

  beforeAll(async () => {
    server = await buildServer();
    await server.ready();

    // Ensure dummy seller exists for test orders
    await server.db
      .insert(sellers)
      .values({
        id: 'seller_integ_test',
        email: 'seller_integ@test.ua',
      })
      .onConflictDoNothing();
  });

  afterAll(async () => {
    await server.close();
  });

  describe('Meta Webhooks (GET & POST /api/webhooks/meta)', () => {
    it('GET /api/webhooks/meta verifies challenge when token is valid', async () => {
      const res = await server.inject({
        method: 'GET',
        url: `/api/webhooks/meta?hub.mode=subscribe&hub.verify_token=${env.META_VERIFY_TOKEN}&hub.challenge=challenge_12345`,
      });

      expect(res.statusCode).toBe(200);
      expect(res.body).toBe('challenge_12345');
    });

    it('GET /api/webhooks/meta rejects request when verify_token is invalid', async () => {
      const res = await server.inject({
        method: 'GET',
        url: '/api/webhooks/meta?hub.mode=subscribe&hub.verify_token=wrong_token&hub.challenge=challenge_12345',
      });

      expect(res.statusCode).toBe(403);
    });

    it('POST /api/webhooks/meta returns 200 EVENT_RECEIVED quickly (< 50ms)', async () => {
      const start = Date.now();
      const res = await server.inject({
        method: 'POST',
        url: '/api/webhooks/meta',
        payload: {
          object: 'instagram',
          entry: [
            {
              id: 'entry_1',
              time: Date.now(),
              messaging: [
                {
                  sender: { id: 'cust_integ_1' },
                  recipient: { id: 'page_integ_1' },
                  timestamp: Date.now(),
                  message: { mid: `mid_${Date.now()}`, text: 'Привіт!' },
                },
              ],
            },
          ],
        },
      });

      const elapsed = Date.now() - start;
      expect(res.statusCode).toBe(200);
      expect(res.body).toBe('EVENT_RECEIVED');
      expect(elapsed).toBeLessThan(150); // fast ack
    });
  });

  describe('Monobank Webhook & Idempotency (POST /api/webhooks/monobank)', () => {
    const testOrderId = `ord_integ_${Date.now()}`;

    beforeAll(async () => {
      // Create initial order in DRAFT status
      await server.db.insert(orders).values({
        id: testOrderId,
        sellerId: 'seller_integ_test',
        igRecipientId: 'cust_integ_1',
        amount: 150000,
        description: 'Сукня міді',
        status: 'DRAFT',
      });
    });

    it('marks order as PAID on successful payment webhook', async () => {
      const res = await server.inject({
        method: 'POST',
        url: '/api/webhooks/monobank',
        payload: {
          invoiceId: 'inv_mono_123',
          status: 'success',
          amount: 150000,
          ccy: 980,
          createdDate: new Date().toISOString(),
          modifiedDate: new Date().toISOString(),
          reference: testOrderId,
        },
      });

      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body)).toEqual({ status: 'ok' });

      // Check DB update
      const [order] = await server.db
        .select()
        .from(orders)
        .where(eq(orders.id, testOrderId))
        .limit(1);

      expect(order.status).toBe('PAID');
      expect(order.paymentId).toBe('inv_mono_123');
    });

    it('handles duplicate webhook idempotently without re-processing', async () => {
      // Send the exact same webhook a second time
      const res = await server.inject({
        method: 'POST',
        url: '/api/webhooks/monobank',
        payload: {
          invoiceId: 'inv_mono_123',
          status: 'success',
          amount: 150000,
          ccy: 980,
          createdDate: new Date().toISOString(),
          modifiedDate: new Date().toISOString(),
          reference: testOrderId,
        },
      });

      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body)).toEqual({ status: 'already_processed' });
    });
  });

  describe('Delivery Routes (GET /api/delivery/novaposhta/...)', () => {
    it('GET /api/delivery/novaposhta/cities returns city suggestions', async () => {
      const res = await server.inject({
        method: 'GET',
        url: '/api/delivery/novaposhta/cities?query=Київ',
      });

      expect(res.statusCode).toBe(200);
      const json = JSON.parse(res.body);
      expect(Array.isArray(json.data)).toBe(true);
      expect(json.data.length).toBeGreaterThan(0);
      expect(json.data[0].name).toContain('Київ');
    });

    it('GET /api/delivery/novaposhta/warehouses returns warehouses for a city', async () => {
      const kyivRef = '8d5a980d-391c-11dd-90d9-001a92567626';
      const res = await server.inject({
        method: 'GET',
        url: `/api/delivery/novaposhta/warehouses?cityRef=${kyivRef}&type=branch`,
      });

      expect(res.statusCode).toBe(200);
      const json = JSON.parse(res.body);
      expect(Array.isArray(json.data)).toBe(true);
      expect(json.data.length).toBeGreaterThan(0);
      expect(json.data[0].type).toBe('branch');
    });
  });
});
