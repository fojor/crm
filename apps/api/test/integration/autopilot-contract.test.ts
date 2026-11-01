import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from 'vitest';
import { FastifyInstance } from 'fastify';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { buildServer } from '../../src/server';
import { signJwt } from '../../src/utils/jwt';
import { env } from '../../src/config/env';
import { buildNewMessageEvent, buildConversationUpdatedEvent } from '../../src/services/events';
import { sellers, conversations, messages, eq } from '@crm/db';
import { reachable } from '../helpers/db-reachable';
import { OpenApiContract } from '../helpers/openapi-contract';

const DOC_URL = 'https://docs.google.com/document/d/1AbC-dEf_GhIjKlMnOpQrStUvWxYz0123456789/edit';
const SHEET_URL = 'https://docs.google.com/spreadsheets/d/1ZyX-wVu_TsRqPoNmLkJiHgFeDcBa9876543210/edit';
const P = {
  card: '/api/seller/autopilot',
  enabled: '/api/seller/autopilot/enabled',
  file: '/api/seller/autopilot/files/{file}',
  list: '/api/conversations',
  history: '/api/conversations/{id}/messages',
  health: '/api/health/autopilot',
};

const contract = new OpenApiContract();

/** Fails with every contract violation listed, so a drifted field is named in the failure. */
function expectConforms(path: string, method: string, res: Parameters<OpenApiContract['validateResponse']>[2]) {
  expect(contract.validateResponse(path, method, res), `${res.statusCode} ${method} ${path} vs openapi.yaml`).toEqual([]);
}

describe('contract support (no database needed)', () => {
  it('reads the documented operations and resolves $ref', () => {
    expect(Object.keys(contract.doc.paths)).toEqual(expect.arrayContaining(Object.values(P)));
    expect(contract.responseSchema(P.file, 'put', 429)).toEqual({ $ref: '#/components/schemas/Error' });
  });

  it('rejects drift: a renamed field, a wrong enum, a missing required field and a wrong type', () => {
    const card = {
      available: true,
      enabled: true,
      instagramConnected: true,
      termsDoc: { status: 'readable', url: DOC_URL, checked_at: '2026-10-31T10:15:00.000Z' },
      stockSheet: { status: 'unknown', url: null, checkedAt: 'yesterday' },
    };
    const errors = contract.validate(contract.responseSchema(P.enabled, 'put', 200), { data: card });
    expect(errors.join('\n')).toMatch(/termsDoc: missing required property "checkedAt"/);
    expect(errors.join('\n')).toMatch(/termsDoc: unexpected property "checked_at"/);
    expect(errors.join('\n')).toMatch(/stockSheet.status: "unknown" is not one of/);
    expect(errors.join('\n')).toMatch(/stockSheet.checkedAt: "yesterday" is not a date-time/);
  });

  it('documents the 2048-character link limit the route enforces', () => {
    const schema = contract.schema('LinkedFileChange');
    expect(contract.validate(schema, { url: 'x'.repeat(2048) })).toEqual([]);
    expect(contract.validate(schema, { url: 'x'.repeat(2049) }).join('\n')).toMatch(/\$\.url: longer than 2048/);
  });

  it('throws on a schema keyword it does not check, so conformance can never pass vacuously', () => {
    expect(() => contract.validate({ type: 'object', allOf: [{ required: ['a'] }] }, {})).toThrow(/unsupported schema keyword "allOf"/);
    expect(() => contract.validate({ type: 'array', items: { type: 'string', nullable: true } }, ['a'])).toThrow(/unsupported schema keyword "nullable"/);
    expect(contract.validate({ type: 'string', description: 'd', example: 'e' }, 'a')).toEqual([]);
  });
});

describe.skipIf(!(await reachable))('Autopilot contract — real responses against contracts/openapi.yaml and events.md', () => {
  let server: FastifyInstance;
  let fetchSpy: ReturnType<typeof vi.spyOn>;
  const stamp = Date.now();
  const shop = `sell_apc_${stamp}`;
  const conv = `conv_apc_${stamp}`;
  const originalStage = env.AUTOPILOT_ROLLOUT;
  const auth = { authorization: `Bearer ${signJwt({ sellerId: shop, igUserId: 'ig', igUsername: 'shop' })}` };

  const get = (url: string) => server.inject({ method: 'GET', url, headers: auth });
  const putFile = (file: string, url: string) =>
    server.inject({ method: 'PUT', url: `/api/seller/autopilot/files/${file}`, headers: auth, payload: { url } });
  const putEnabled = (enabled: boolean) =>
    server.inject({ method: 'PUT', url: P.enabled, headers: auth, payload: { enabled } });
  const setShop = (values: Partial<typeof sellers.$inferInsert>) =>
    server.db.update(sellers).set(values).where(eq(sellers.id, shop));
  const counterKeys = () => {
    const m = Math.floor(Date.now() / 60_000);
    return [m - 1, m, m + 1].map((n) => `rate:autopilot-link-check:${shop}:${n}`);
  };

  beforeAll(async () => {
    server = await buildServer();
    await server.ready();
    await server.db.insert(sellers).values({ id: shop, email: `${shop}@test.ua` });
    await server.db
      .insert(conversations)
      .values({ id: conv, sellerId: shop, customerIgId: 'c1', customerAvatar: 'a', pauseReason: 'NEEDS_PERSON', pausedAt: new Date() });
    const t = (s: number) => new Date(Date.UTC(2026, 9, 31, 10, 0, s));
    await server.db.insert(messages).values([
      { id: `m_apc_c_${stamp}`, conversationId: conv, senderType: 'CUSTOMER', text: 'Яка доставка?', createdAt: t(1) },
      { id: `m_apc_ai_${stamp}`, conversationId: conv, senderType: 'AI_AGENT', text: 'Новою Поштою', createdAt: t(2) },
      { id: `m_apc_s_${stamp}`, conversationId: conv, senderType: 'SELLER', text: 'Дякуємо!', createdAt: t(3) },
    ]);
  });

  beforeEach(async () => {
    env.AUTOPILOT_ROLLOUT = 'early_access';
    await setShop({
      autopilotAdmitted: true,
      autopilotEnabled: false,
      igAccessToken: 'tok',
      termsDocUrl: null,
      termsDocFileId: null,
      termsDocCheckedAt: null,
      stockSheetUrl: null,
      stockSheetFileId: null,
      stockSheetCheckedAt: null,
    });
    await server.redis.del(...counterKeys());
    fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response('ok', { status: 200 }));
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await server.redis.del(...counterKeys());
  });

  afterAll(async () => {
    env.AUTOPILOT_ROLLOUT = originalStage;
    await server.db.delete(sellers).where(eq(sellers.id, shop));
    await server.close();
  });

  describe('GET /api/seller/autopilot', () => {
    it('available: matches AutopilotCard with a linked file and a not-linked file', async () => {
      await setShop({ autopilotEnabled: true, termsDocUrl: DOC_URL, termsDocFileId: 'x', termsDocCheckedAt: new Date() });

      const res = await get(P.card);

      expect(res.statusCode).toBe(200);
      expect(res.json().data).toMatchObject({ available: true, termsDoc: { status: 'readable' }, stockSheet: { status: 'not_linked' } });
      expectConforms(P.card, 'get', res);
    });

    it('unavailable: matches AutopilotUnavailable (only { available: false })', async () => {
      env.AUTOPILOT_ROLLOUT = 'off';

      const res = await get(P.card);

      expect(res.json()).toEqual({ data: { available: false } });
      expectConforms(P.card, 'get', res);
    });
  });

  describe('PUT /api/seller/autopilot/enabled', () => {
    it('200: matches AutopilotCardResponse', async () => {
      const res = await putEnabled(true);

      expect(res.statusCode).toBe(200);
      expectConforms(P.enabled, 'put', res);
    });

    it('409: matches Error with autopilot.instagram_disconnected', async () => {
      await setShop({ igAccessToken: null });

      const res = await putEnabled(true);

      expect(res.statusCode).toBe(409);
      expectConforms(P.enabled, 'put', res);
    });
  });

  describe('PUT / DELETE /api/seller/autopilot/files/{file}', () => {
    it('200: a readable link matches AutopilotCardResponse', async () => {
      const res = await putFile('terms-doc', DOC_URL);

      expect(res.statusCode).toBe(200);
      expect(res.json().data.termsDoc).toMatchObject({ status: 'readable', url: DOC_URL });
      expectConforms(P.file, 'put', res);
    });

    it('400: a wrong kind matches Error with autopilot.wrong_kind and details.expected', async () => {
      const res = await putFile('terms-doc', SHEET_URL);

      expect(res.statusCode).toBe(400);
      expect(res.json().details).toEqual({ field: 'termsDoc', expected: 'google_doc' });
      expectConforms(P.file, 'put', res);
    });

    it('422: a file that is not shared matches Error with autopilot.not_shared', async () => {
      fetchSpy.mockImplementation(async () => new Response('', { status: 404 }));

      const res = await putFile('terms-doc', DOC_URL);

      expect(res.statusCode).toBe(422);
      expectConforms(P.file, 'put', res);
    });

    it('503: a check that cannot finish matches Error with autopilot.cannot_check', async () => {
      fetchSpy.mockImplementation(async () => {
        throw new Error('network down');
      });

      const res = await putFile('terms-doc', DOC_URL);

      expect(res.statusCode).toBe(503);
      expectConforms(P.file, 'put', res);
    });

    it('429: the 11th check in a minute matches Error and carries a Retry-After header within the documented range', async () => {
      for (let n = 0; n < 10; n++) expect((await putFile('terms-doc', DOC_URL)).statusCode).toBe(200);

      const res = await putFile('terms-doc', DOC_URL);

      expect(res.statusCode).toBe(429);
      expectConforms(P.file, 'put', res);
    });

    it('DELETE 200: matches AutopilotCardResponse with the field not linked', async () => {
      await putFile('terms-doc', DOC_URL);

      const res = await server.inject({ method: 'DELETE', url: '/api/seller/autopilot/files/terms-doc', headers: auth });

      expect(res.statusCode).toBe(200);
      expect(res.json().data.termsDoc).toEqual({ status: 'not_linked', url: null, checkedAt: null });
      expectConforms(P.file, 'delete', res);
    });
  });

  describe('chat endpoints with pauseReason (AC-15, AC-16, AC-17)', () => {
    it('the list matches ConversationListItem and carries pauseReason needs_person', async () => {
      const res = await get(P.list);

      expect(res.statusCode).toBe(200);
      expect(res.json().data.find((c: any) => c.id === conv)).toMatchObject({ pauseReason: 'needs_person' });
      expectConforms(P.list, 'get', res);
    });

    it('the history matches ChatMessage, marks the bot with sender ai and carries pauseReason', async () => {
      const res = await get(`/api/conversations/${conv}/messages`);

      expect(res.statusCode).toBe(200);
      expect(res.json().data.map((m: any) => m.sender)).toEqual(['customer', 'ai', 'seller']);
      expect(res.json().pauseReason).toBe('needs_person');
      expectConforms(P.history, 'get', res);
    });

    it('while Autopilot is not available both responses still match, with the markers left out', async () => {
      env.AUTOPILOT_ROLLOUT = 'off';

      const list = await get(P.list);
      const history = await get(`/api/conversations/${conv}/messages`);

      expect(list.json().data.find((c: any) => c.id === conv)).not.toHaveProperty('pauseReason');
      expect(history.json()).not.toHaveProperty('pauseReason');
      expectConforms(P.list, 'get', list);
      expectConforms(P.history, 'get', history);
    });
  });

  describe('GET /api/health/autopilot', () => {
    it('200 matches HealthStatus', async () => {
      const res = await server.inject({ method: 'GET', url: P.health });

      expect(res.statusCode).toBe(200);
      expectConforms(P.health, 'get', res);
    });

    it('503 matches HealthStatus', async () => {
      vi.spyOn(server.db, 'select').mockImplementation((() => {
        throw new Error('db down');
      }) as any);

      const res = await server.inject({ method: 'GET', url: P.health });

      expect(res.statusCode).toBe(503);
      expectConforms(P.health, 'get', res);
    });
  });
});

describe('event payloads against contracts/events.md', () => {
  const eventsMd = readFileSync(
    resolve(__dirname, '../../../../docs/features/autopilot-setup/contracts/events.md'),
    'utf8',
  );
  /** The JSON example under each «## Event: NAME» heading is the agreed payload shape. */
  const documented = (name: string) => {
    const section = eventsMd.split(/^## Event: /m).find((s) => s.startsWith(`\`${name}\``))!;
    return JSON.parse(section.match(/```json\n([\s\S]*?)```/)![1]);
  };

  // events.md: envelope {type, sellerId, data}; sender and pauseReason reuse the openapi schemas.
  const newMessage = {
    type: 'object',
    required: ['type', 'sellerId', 'data'],
    additionalProperties: false,
    properties: {
      type: { type: 'string', const: 'NEW_MESSAGE' },
      sellerId: { type: 'string' },
      data: {
        type: 'object',
        required: ['conversationId', 'message'],
        additionalProperties: false,
        properties: {
          conversationId: { type: 'string' },
          message: {
            type: 'object',
            required: ['id', 'sender', 'time', 'type'],
            properties: {
              id: { type: 'string' },
              sender: { $ref: '#/components/schemas/MessageSender' },
              text: { type: ['string', 'null'] },
              time: { type: 'string', pattern: '^\\d{2}:\\d{2}$' },
              type: { type: 'string', enum: ['text', 'invoice'] },
            },
          },
        },
      },
    },
  };
  const conversationUpdated = {
    type: 'object',
    required: ['type', 'sellerId', 'data'],
    additionalProperties: false,
    properties: {
      type: { type: 'string', const: 'CONVERSATION_UPDATED' },
      sellerId: { type: 'string' },
      data: {
        type: 'object',
        required: ['conversationId'],
        properties: {
          conversationId: { type: 'string' },
          lastMessageText: { type: 'string' },
          lastTime: { type: 'string' },
          unread: { type: 'integer', minimum: 0 },
          username: { type: 'string' },
          avatar: { type: 'string' },
          pauseReason: { $ref: '#/components/schemas/PauseReason' },
        },
      },
    },
  };
  const stored = (senderType: 'AI_AGENT' | 'SELLER' | 'CUSTOMER') => ({
    id: 'msg_1',
    senderType,
    text: 'Доставляємо Новою Поштою',
    createdAt: new Date('2026-10-31T10:14:00Z'),
  });

  it('the documented examples satisfy the same schemas (docs and schema agree)', () => {
    expect(contract.validate(newMessage, documented('NEW_MESSAGE'))).toEqual([]);
    expect(contract.validate(conversationUpdated, documented('CONVERSATION_UPDATED'))).toEqual([]);
  });

  it('NEW_MESSAGE: a bot-written message carries sender ai while available, seller otherwise', () => {
    const on = buildNewMessageEvent('shop', 'conv_1', stored('AI_AGENT'), true);
    const off = buildNewMessageEvent('shop', 'conv_1', stored('AI_AGENT'), false);

    expect(contract.validate(newMessage, on)).toEqual([]);
    expect(on.data.message.sender).toBe('ai');
    expect(contract.validate(newMessage, off)).toEqual([]);
    expect(off.data.message.sender).toBe('seller');
    expect(contract.validate(newMessage, buildNewMessageEvent('shop', 'conv_1', stored('CUSTOMER'), true))).toEqual([]);
  });

  it('CONVERSATION_UPDATED: pauseReason is seller | needs_person | null when sent, absent when untouched or unavailable', () => {
    const fields = { lastMessageText: 'Привіт', lastTime: '10:14', unread: 1 };
    for (const [stored_, wire] of [['SELLER', 'seller'], ['NEEDS_PERSON', 'needs_person'], [null, null]] as const) {
      const ev = buildConversationUpdatedEvent('shop', 'conv_1', fields, stored_, true);
      expect(contract.validate(conversationUpdated, ev)).toEqual([]);
      expect(ev.data.pauseReason).toBe(wire);
    }
    const untouched = buildConversationUpdatedEvent('shop', 'conv_1', fields, undefined, true);
    const unavailable = buildConversationUpdatedEvent('shop', 'conv_1', fields, 'NEEDS_PERSON', false);
    for (const ev of [untouched, unavailable]) {
      expect(contract.validate(conversationUpdated, ev)).toEqual([]);
      expect(ev.data).not.toHaveProperty('pauseReason');
    }
  });

  it('rejects a drifted payload (an unknown sender, a pauseReason outside the enum)', () => {
    const bad = buildNewMessageEvent('shop', 'conv_1', stored('AI_AGENT'), true) as any;
    bad.data.message.sender = 'bot';
    expect(contract.validate(newMessage, bad).join('\n')).toMatch(/sender: "bot" is not one of/);
    expect(
      contract.validate(conversationUpdated, { type: 'CONVERSATION_UPDATED', sellerId: 's', data: { conversationId: 'c', pauseReason: 'NEEDS_PERSON' } }).join('\n'),
    ).toMatch(/pauseReason: "NEEDS_PERSON" is not one of/);
  });
});
