import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildServer } from '../../src/server';
import { signJwt } from '../../src/utils/jwt';
import { env } from '../../src/config/env';
import { sellers, conversations, messages, eq } from '@crm/db';
import { reachable } from '../helpers/db-reachable';

vi.mock('../../src/services/events', () => ({
  broadcastSellerEvent: vi.fn().mockResolvedValue(undefined),
}));

describe.skipIf(!(await reachable))('Conversations Routes — Autopilot markers', () => {
  let server: FastifyInstance;

  beforeAll(async () => {
    server = await buildServer();
    await server.ready();
  });

  afterAll(async () => {
    await server.close();
  });

  describe('Autopilot markers in the chat list and history (AC-06, AC-07, AC-15, AC-16, AC-17)', () => {
    const stamp = Date.now();
    const shop = `sell_chat_ap_${stamp}`;
    const otherShop = `sell_chat_ap_other_${stamp}`;
    const convSeller = `conv_ap_seller_${stamp}`;
    const convPerson = `conv_ap_person_${stamp}`;
    const convActive = `conv_ap_active_${stamp}`;
    const convOther = `conv_ap_other_${stamp}`;
    const originalStage = env.AUTOPILOT_ROLLOUT;
    let auth: Record<string, string>;

    const list = async () => {
      const res = await server.inject({ method: 'GET', url: '/api/conversations', headers: auth });
      return res.json().data as any[];
    };
    const history = (id: string) =>
      server.inject({ method: 'GET', url: `/api/conversations/${id}/messages`, headers: auth });
    const setShop = (values: Partial<typeof sellers.$inferInsert>) =>
      server.db.update(sellers).set(values).where(eq(sellers.id, shop));

    beforeAll(async () => {
      auth = { authorization: `Bearer ${signJwt({ sellerId: shop, igUserId: 'ig', igUsername: 'shop' })}` };
      await server.db.insert(sellers).values([
        { id: shop, email: `${shop}@test.ua`, igAccessToken: 'mock-token', autopilotAdmitted: true, autopilotEnabled: true },
        { id: otherShop, email: `${otherShop}@test.ua` },
      ]);
      await server.db.insert(conversations).values([
        { id: convSeller, sellerId: shop, customerIgId: 'c1', customerAvatar: 'a', pauseReason: 'SELLER', pausedAt: new Date() },
        { id: convPerson, sellerId: shop, customerIgId: 'c2', customerAvatar: 'a', pauseReason: 'NEEDS_PERSON', pausedAt: new Date() },
        { id: convActive, sellerId: shop, customerIgId: 'c3', customerAvatar: 'a' },
        { id: convOther, sellerId: otherShop, customerIgId: 'c4', customerAvatar: 'a' },
      ]);
      const t = (s: number) => new Date(Date.UTC(2026, 9, 31, 10, 0, s));
      await server.db.insert(messages).values([
        { id: `m_ap_c_${stamp}`, conversationId: convPerson, senderType: 'CUSTOMER', text: 'Скільки доставка?', createdAt: t(1) },
        { id: `m_ap_ai_${stamp}`, conversationId: convPerson, senderType: 'AI_AGENT', text: 'За тарифами НП.', createdAt: t(2) },
        { id: `m_ap_s_${stamp}`, conversationId: convPerson, senderType: 'SELLER', text: 'Додам від себе.', createdAt: t(3) },
        { id: `m_ap_sys_${stamp}`, conversationId: convPerson, senderType: 'SYSTEM', text: 'Оплату отримано', createdAt: t(4) },
      ]);
    });

    beforeEach(async () => {
      env.AUTOPILOT_ROLLOUT = 'early_access';
      await setShop({ autopilotAdmitted: true, autopilotEnabled: true });
    });

    afterAll(async () => {
      env.AUTOPILOT_ROLLOUT = originalStage;
      await server.db.delete(sellers).where(eq(sellers.id, shop));
      await server.db.delete(sellers).where(eq(sellers.id, otherShop));
    });

    it('the list no longer carries isAutopilotEnabled', async () => {
      for (const item of await list()) expect(item).not.toHaveProperty('isAutopilotEnabled');
    });

    it('AC-16 / AC-17: while available, the list carries each pause reason, null when not paused', async () => {
      const byId = Object.fromEntries((await list()).map((c) => [c.id, c]));
      expect(byId[convSeller].pauseReason).toBe('seller');
      expect(byId[convPerson].pauseReason).toBe('needs_person');
      expect(byId[convActive]).toHaveProperty('pauseReason', null);
      expect(byId[convOther]).toBeUndefined();
    });

    it('AC-04: pauses are still shown while Autopilot is off', async () => {
      await setShop({ autopilotEnabled: false });
      const byId = Object.fromEntries((await list()).map((c) => [c.id, c]));
      expect(byId[convSeller].pauseReason).toBe('seller');
      const res = await history(convPerson);
      expect(res.json().pauseReason).toBe('needs_person');
    });

    it('AC-07: not available (stage off, or not admitted) → no pauseReason key in the list', async () => {
      env.AUTOPILOT_ROLLOUT = 'off';
      for (const item of await list()) expect(item).not.toHaveProperty('pauseReason');

      env.AUTOPILOT_ROLLOUT = 'early_access';
      await setShop({ autopilotAdmitted: false });
      for (const item of await list()) expect(item).not.toHaveProperty('pauseReason');
    });

    it('AC-15: while available, history maps AI_AGENT → ai and carries the pause reason', async () => {
      const res = await history(convPerson);
      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.data.map((m: any) => m.sender)).toEqual(['customer', 'ai', 'seller', 'seller']);
      expect(body.pauseReason).toBe('needs_person');
    });

    it('history of a never-paused conversation carries pauseReason null', async () => {
      expect((await history(convActive)).json()).toHaveProperty('pauseReason', null);
    });

    it('AC-07: not available → AI_AGENT shows as seller and there is no pauseReason key', async () => {
      env.AUTOPILOT_ROLLOUT = 'off';
      const body = (await history(convPerson)).json();
      expect(body.data.map((m: any) => m.sender)).toEqual(['customer', 'seller', 'seller', 'seller']);
      expect(body).not.toHaveProperty('pauseReason');
    });

    it('AC-06: another Shop\'s conversation history → 404, nothing revealed', async () => {
      const res = await history(convOther);
      expect(res.statusCode).toBe(404);
      expect(res.json().message).toBe('Діалог не знайдено');
      expect(res.json()).not.toHaveProperty('pauseReason');
    });
  });
});
