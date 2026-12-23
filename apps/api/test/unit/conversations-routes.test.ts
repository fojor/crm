import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildServer } from '../../src/server';
import { signJwt } from '../../src/utils/jwt';

vi.mock('../../src/services/events', () => ({
  broadcastSellerEvent: vi.fn().mockResolvedValue(undefined),
}));

describe('Conversations Routes Unit Tests', () => {
  let server: FastifyInstance;
  let validToken: string;

  beforeAll(async () => {
    server = await buildServer();
    await server.ready();

    validToken = signJwt({
      sellerId: 'sell_test_123',
      igUserId: 'ig_user_123',
      igUsername: 'linen_mood.ua',
    });
  });

  afterAll(async () => {
    await server.close();
  });

  describe('Authentication & Authorization', () => {
    it('rejects GET /api/conversations without token with 401', async () => {
      const res = await server.inject({
        method: 'GET',
        url: '/api/conversations',
      });

      expect(res.statusCode).toBe(401);
      const body = JSON.parse(res.body);
      expect(body.message).toContain('Необхідна авторизація через Instagram');
    });

    it('rejects POST /api/conversations/:id/messages without token with 401', async () => {
      const res = await server.inject({
        method: 'POST',
        url: '/api/conversations/conv_1/messages',
        payload: { text: 'Привіт' },
      });

      expect(res.statusCode).toBe(401);
    });

    it('rejects POST /api/conversations/:id/invoice without token with 401', async () => {
      const res = await server.inject({
        method: 'POST',
        url: '/api/conversations/conv_1/invoice',
        payload: { amount: 500, description: 'Футболка' },
      });

      expect(res.statusCode).toBe(401);
    });
  });

  describe('Validation on Message & Invoice Creation', () => {
    it('validates empty message text with 400', async () => {
      const res = await server.inject({
        method: 'POST',
        url: '/api/conversations/conv_1/messages',
        headers: {
          authorization: `Bearer ${validToken}`,
        },
        payload: {
          text: '   ',
        },
      });

      expect(res.statusCode).toBe(400);
      const body = JSON.parse(res.body);
      expect(body.message).toContain('Повідомлення не може бути порожнім');
    });

    it('validates invalid invoice amount (zero or negative) with 400', async () => {
      const res = await server.inject({
        method: 'POST',
        url: '/api/conversations/conv_1/invoice',
        headers: {
          authorization: `Bearer ${validToken}`,
        },
        payload: {
          amount: 0,
          description: 'Лляна сорочка',
        },
      });

      expect(res.statusCode).toBe(400);
      const body = JSON.parse(res.body);
      expect(body.message).toContain('Сума має бути більшою за 0');
    });

    it('validates invoice description length with 400', async () => {
      const res = await server.inject({
        method: 'POST',
        url: '/api/conversations/conv_1/invoice',
        headers: {
          authorization: `Bearer ${validToken}`,
        },
        payload: {
          amount: 1450,
          description: 'A',
        },
      });

      expect(res.statusCode).toBe(400);
      const body = JSON.parse(res.body);
      expect(body.message).toContain('Опис має містити мінімум 2 символи');
    });

    it('validates messageId requirement on emoji reaction with 400', async () => {
      const res = await server.inject({
        method: 'POST',
        url: '/api/conversations/conv_1/reactions',
        headers: {
          authorization: `Bearer ${validToken}`,
        },
        payload: {
          reaction: '❤️',
        },
      });

      expect(res.statusCode).toBe(400);
      const body = JSON.parse(res.body);
      expect(body.message).toContain('messageId обов’язкове');
    });
  });

  describe('Invoice vs Notification Classification Logic', () => {
    it('properly distinguishes invoice links from payment confirmation messages', () => {
      const classifyMessage = (text: string, orderId?: string | null) => {
        return (
          orderId != null ||
          ((text.includes('pay.indirect.biz') ||
            text.includes('pay.mbnk.biz') ||
            text.includes('Рахунок на оплату')) &&
            !text.includes('Оплату отримано'))
        );
      };

      // 1. Звичайне посилання на оплату (без orderId)
      const invoiceMsg = '💳 Рахунок на оплату: Сорочка (1200 грн)\n👉 Оформити доставку та сплатити: https://pay.indirect.biz/k9test1';
      expect(classifyMessage(invoiceMsg, null)).toBe(true);

      // 2. Повідомлення про підтвердження оплати з ТТН
      const paidMsgWithTtn = '🎉 Оплату отримано! Ми створили для вас ТТН Нової Пошти: 2045 1234 5678 90.';
      expect(classifyMessage(paidMsgWithTtn, null)).toBe(false);

      // 3. Звичайний текст
      const textMsg = 'Доброго дня, чи є у наявності розмір M?';
      expect(classifyMessage(textMsg, null)).toBe(false);
    });
  });
});

