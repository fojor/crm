import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildServer } from '../../src/server';
import { eq, orders, sellers } from '@crm/db';

describe('Checkout Routes (GET & POST /api/checkout/:id)', () => {
  let server: FastifyInstance;
  const testOrderId = `chk_test_${Date.now()}`;
  const testSellerId = `seller_chk_${Date.now()}`;

  beforeAll(async () => {
    server = await buildServer();
    await server.ready();

    // 1. Create seller
    await server.db.insert(sellers).values({
      id: testSellerId,
      email: `chk_seller_${Date.now()}@test.ua`,
      igUsername: 'linen_mood.ua',
    });

    // 2. Create order in DRAFT
    await server.db.insert(orders).values({
      id: testOrderId,
      sellerId: testSellerId,
      igRecipientId: 'cust_ig_999',
      amount: 145000, // 1450.00 UAH
      description: 'Лляна сорочка Oversize (Беж, L)',
      status: 'DRAFT',
    });
  });

  afterAll(async () => {
    await server.close();
  });

  describe('GET /api/checkout/:id', () => {
    it('returns 404 for non-existent order', async () => {
      const res = await server.inject({
        method: 'GET',
        url: '/api/checkout/non_existent_slug',
      });

      expect(res.statusCode).toBe(404);
    });

    it('returns order details and shop metadata for valid order', async () => {
      const res = await server.inject({
        method: 'GET',
        url: `/api/checkout/${testOrderId}`,
      });

      expect(res.statusCode).toBe(200);
      const json = JSON.parse(res.body);
      expect(json.id).toBe(testOrderId);
      expect(json.amount).toBe(145000);
      expect(json.description).toBe('Лляна сорочка Oversize (Беж, L)');
      expect(json.status).toBe('DRAFT');
      expect(json.shop.name).toBe('@linen_mood.ua');
    });
  });

  describe('POST /api/checkout/:id/pay', () => {
    it('rejects with 400 when required fields are missing or invalid phone', async () => {
      const res = await server.inject({
        method: 'POST',
        url: `/api/checkout/${testOrderId}/pay`,
        payload: {
          customerName: '',
          customerPhone: '12345', // invalid
          deliveryCityRef: '',
        },
      });

      expect(res.statusCode).toBe(400);
    });

    it('validates checkout form, updates order and returns paymentUrl', async () => {
      const res = await server.inject({
        method: 'POST',
        url: `/api/checkout/${testOrderId}/pay`,
        payload: {
          customerName: 'Коваль Олена',
          customerPhone: '0971234567',
          deliveryCityRef: '8d5a980d-391c-11dd-90d9-001a92567626',
          deliveryCityName: 'Київ',
          deliveryWarehouseRef: 'wh_42_kyiv',
          deliveryWarehouseNum: '42',
        },
      });

      expect(res.statusCode).toBe(200);
      const json = JSON.parse(res.body);
      expect(json.paymentUrl).toBeDefined();
      expect(json.invoiceId).toBeDefined();
      expect(json.status).toBe('PROCESSING');

      // Verify DB update
      const [updatedOrder] = await server.db
        .select()
        .from(orders)
        .where(eq(orders.id, testOrderId))
        .limit(1);

      expect(updatedOrder.status).toBe('PROCESSING');
      expect(updatedOrder.customerName).toBe('Коваль Олена');
      expect(updatedOrder.customerPhone).toBe('+380971234567'); // normalized
      expect(updatedOrder.deliveryWarehouseNum).toBe('42');
      expect(updatedOrder.paymentId).toBe(json.invoiceId);
    });
  });
});
