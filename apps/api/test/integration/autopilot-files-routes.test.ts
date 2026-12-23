import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import { FastifyInstance } from 'fastify';

const { checkLinkedFile } = vi.hoisted(() => ({ checkLinkedFile: vi.fn() }));

vi.mock('../../src/services/google-files', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/services/google-files')>()),
  checkLinkedFile,
}));

import { buildServer } from '../../src/server';
import { signJwt } from '../../src/utils/jwt';
import { env } from '../../src/config/env';
import { sellers, eq } from '@crm/db';
import { reachable } from '../helpers/db-reachable';

const DOC_ID = '1AbC-dEf_GhIjKlMnOpQrStUvWxYz0123456789';
const SHEET_ID = '1ZyX-wVu_TsRqPoNmLkJiHgFeDcBa9876543210';
const DOC_URL = `https://docs.google.com/document/d/${DOC_ID}/edit`;
const SHEET_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/edit#gid=0`;
const OLD_DOC_URL = 'https://docs.google.com/document/d/oldDoc/edit';
const OLD_CHECKED = new Date('2026-10-30T08:00:00.000Z');

describe.skipIf(!(await reachable))('Linked file routes — PUT / DELETE /api/seller/autopilot/files/{file}', () => {
  let server: FastifyInstance;
  const stamp = Date.now();
  const shop = `sell_afr_${stamp}`;
  const originalStage = env.AUTOPILOT_ROLLOUT;
  const auth = { authorization: `Bearer ${signJwt({ sellerId: shop, igUserId: 'ig', igUsername: 'shop' })}` };

  const put = (file: string, payload: unknown, headers: Record<string, string> = auth) =>
    server.inject({ method: 'PUT', url: `/api/seller/autopilot/files/${file}`, headers, payload: payload as any });
  const del = (file: string, headers: Record<string, string> = auth) =>
    server.inject({ method: 'DELETE', url: `/api/seller/autopilot/files/${file}`, headers });
  const readShop = async () => (await server.db.select().from(sellers).where(eq(sellers.id, shop)))[0];

  async function resetShop(values: Partial<typeof sellers.$inferInsert> = {}) {
    await server.db
      .update(sellers)
      .set({
        autopilotEnabled: true,
        autopilotAdmitted: true,
        igAccessToken: 'tok',
        termsDocUrl: OLD_DOC_URL,
        termsDocFileId: 'oldDoc',
        termsDocCheckedAt: OLD_CHECKED,
        stockSheetUrl: null,
        stockSheetFileId: null,
        stockSheetCheckedAt: null,
        ...values,
      })
      .where(eq(sellers.id, shop));
  }

  beforeAll(async () => {
    server = await buildServer();
    await server.ready();
    await server.db.insert(sellers).values({ id: shop, email: `${shop}@test.ua` });
  });

  beforeEach(async () => {
    vi.clearAllMocks();
    env.AUTOPILOT_ROLLOUT = 'early_access';
    await resetShop();
  });

  afterAll(async () => {
    env.AUTOPILOT_ROLLOUT = originalStage;
    await server.db.delete(sellers).where(eq(sellers.id, shop));
    await server.close();
  });

  describe('PUT — save a link', () => {
    it('AC-09: a readable Terms Doc stores link, file id and check time together and returns the card', async () => {
      checkLinkedFile.mockResolvedValue({ status: 'readable' });
      const before = Date.now();

      const res = await put('terms-doc', { url: `  ${DOC_URL}  ` });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.data.termsDoc).toMatchObject({ status: 'readable', url: DOC_URL });
      expect(new Date(body.data.termsDoc.checkedAt).getTime()).toBeGreaterThanOrEqual(before - 1000);
      expect(checkLinkedFile).toHaveBeenCalledWith(expect.anything(), shop, 'doc', DOC_ID);
      const row = await readShop();
      expect(row).toMatchObject({ termsDocUrl: DOC_URL, termsDocFileId: DOC_ID, autopilotEnabled: true });
    });

    it('AC-10: a readable Stock Sheet (tab link) is stored', async () => {
      checkLinkedFile.mockResolvedValue({ status: 'readable' });

      const res = await put('stock-sheet', { url: SHEET_URL });

      expect(res.json().data.stockSheet).toMatchObject({ status: 'readable', url: SHEET_URL });
      expect(checkLinkedFile).toHaveBeenCalledWith(expect.anything(), shop, 'sheet', SHEET_ID);
      expect((await readShop()).stockSheetFileId).toBe(SHEET_ID);
    });

    it('AC-12: a wrong kind → 400 autopilot.wrong_kind naming the expected kind, no check made', async () => {
      const res = await put('terms-doc', { url: SHEET_URL });

      expect(res.statusCode).toBe(400);
      expect(res.json()).toEqual({
        statusCode: 400,
        code: 'autopilot.wrong_kind',
        error: 'Bad Request',
        message: 'Це поле приймає посилання на Google Документ',
        details: { field: 'termsDoc', expected: 'google_doc' },
      });
      expect(checkLinkedFile).not.toHaveBeenCalled();
    });

    it('AC-12: a Doc into the Stock Sheet field → expected google_sheet', async () => {
      const res = await put('stock-sheet', { url: DOC_URL });
      expect(res.json()).toMatchObject({
        code: 'autopilot.wrong_kind',
        message: 'Це поле приймає посилання на Google Таблицю',
        details: { field: 'stockSheet', expected: 'google_sheet' },
      });
    });

    it('spec §6.1: an internal address is wrong kind and never checked', async () => {
      const res = await put('terms-doc', { url: 'http://169.254.169.254/latest/meta-data/' });
      expect(res.json().code).toBe('autopilot.wrong_kind');
      expect(checkLinkedFile).not.toHaveBeenCalled();
    });

    it('AC-11: not shared → 422 with sharing instructions; the previous link and its time stay', async () => {
      checkLinkedFile.mockResolvedValue({ status: 'not_shared' });

      const res = await put('terms-doc', { url: DOC_URL });

      expect(res.statusCode).toBe(422);
      expect(res.json()).toEqual({
        statusCode: 422,
        code: 'autopilot.not_shared',
        error: 'Unprocessable Entity',
        message: 'Файл недоступний. Відкрийте доступ «Усі, хто має посилання — читач» і збережіть ще раз',
        details: { field: 'termsDoc' },
      });
      expect(await readShop()).toMatchObject({ termsDocUrl: OLD_DOC_URL, termsDocFileId: 'oldDoc', termsDocCheckedAt: OLD_CHECKED });
    });

    it('AC-11: not shared into an empty field keeps it not linked', async () => {
      checkLinkedFile.mockResolvedValue({ status: 'not_shared' });
      await put('stock-sheet', { url: SHEET_URL });
      expect(await readShop()).toMatchObject({ stockSheetUrl: null, stockSheetFileId: null, stockSheetCheckedAt: null });
    });

    it('AC-11b: rate limited → 429 cannot_check with Retry-After, no sharing instructions, previous link kept', async () => {
      checkLinkedFile.mockResolvedValue({ status: 'cannot_check', reason: 'rate_limited' });

      const res = await put('terms-doc', { url: DOC_URL });

      expect(res.statusCode).toBe(429);
      expect(res.json()).toEqual({
        statusCode: 429,
        code: 'autopilot.cannot_check',
        error: 'Too Many Requests',
        message: 'Не вдалося перевірити файл зараз. Спробуйте ще раз за хвилину',
        details: { field: 'termsDoc', reason: 'rate_limited' },
      });
      const retryAfter = Number(res.headers['retry-after']);
      expect(retryAfter).toBeGreaterThanOrEqual(1);
      expect(retryAfter).toBeLessThanOrEqual(60);
      expect((await readShop()).termsDocUrl).toBe(OLD_DOC_URL);
    });

    it('AC-11b: Google unavailable → 503 cannot_check, previous link kept', async () => {
      checkLinkedFile.mockResolvedValue({ status: 'cannot_check', reason: 'upstream_unavailable' });

      const res = await put('terms-doc', { url: DOC_URL });

      expect(res.statusCode).toBe(503);
      expect(res.json()).toMatchObject({
        code: 'autopilot.cannot_check',
        message: 'Не вдалося перевірити файл зараз. Спробуйте ще раз за хвилину',
        details: { field: 'termsDoc', reason: 'upstream_unavailable' },
      });
      expect((await readShop()).termsDocUrl).toBe(OLD_DOC_URL);
    });

    it('AC-18: a failed save never touches the switch or the other field', async () => {
      checkLinkedFile.mockResolvedValue({ status: 'readable' });
      await put('stock-sheet', { url: SHEET_URL });
      const saved = await readShop();

      checkLinkedFile.mockResolvedValue({ status: 'not_shared' });
      await put('terms-doc', { url: DOC_URL });

      expect(await readShop()).toMatchObject({
        autopilotEnabled: true,
        stockSheetUrl: SHEET_URL,
        stockSheetCheckedAt: saved.stockSheetCheckedAt,
        termsDocUrl: OLD_DOC_URL,
      });
    });

    it.each([[{}], [{ url: '' }], [{ url: 42 }], [{ url: DOC_URL, sellerId: 'x' }], [{ url: `${DOC_URL}?${'a'.repeat(2048)}` }]])(
      'an invalid body (%j) → 400 request.invalid_body',
      async (payload) => {
        const res = await put('terms-doc', payload);
        expect(res.statusCode).toBe(400);
        expect(res.json().code).toBe('request.invalid_body');
        expect(checkLinkedFile).not.toHaveBeenCalled();
      },
    );

    it('an unknown file segment → 400 request.invalid_body', async () => {
      const res = await put('price-list', { url: DOC_URL });
      expect(res.statusCode).toBe(400);
      expect(res.json().code).toBe('request.invalid_body');
    });

    it('AC-07: not available → 403, nothing checked or written', async () => {
      env.AUTOPILOT_ROLLOUT = 'off';
      const res = await put('terms-doc', { url: DOC_URL });
      expect(res.statusCode).toBe(403);
      expect(res.json().code).toBe('autopilot.not_available');
      expect(checkLinkedFile).not.toHaveBeenCalled();
    });

    it('AC-07: early access and the Shop not admitted → 403, nothing checked or written', async () => {
      env.AUTOPILOT_ROLLOUT = 'early_access';
      await resetShop({ autopilotAdmitted: false });
      const res = await put('terms-doc', { url: DOC_URL });
      expect(res.statusCode).toBe(403);
      expect(res.json().code).toBe('autopilot.not_available');
      expect(checkLinkedFile).not.toHaveBeenCalled();
      expect(await readShop()).toMatchObject({ termsDocUrl: OLD_DOC_URL, termsDocFileId: 'oldDoc', termsDocCheckedAt: OLD_CHECKED });
    });

    it('401 without a token', async () => {
      const res = await put('terms-doc', { url: DOC_URL }, {});
      expect(res.statusCode).toBe(401);
      expect(res.json().code).toBe('auth.unauthorized');
    });

    it('logs one [GoogleFiles] JSON line per check to the console, whatever the Fastify log level', async () => {
      const info = vi.spyOn(console, 'info').mockImplementation(() => {});
      checkLinkedFile.mockResolvedValue({ status: 'readable' });

      await put('stock-sheet', { url: SHEET_URL });
      await put('terms-doc', { url: SHEET_URL });

      const lines = info.mock.calls.filter((c) => c[0] === '[GoogleFiles]').map((c) => JSON.parse(String(c[1])));
      expect(lines).toHaveLength(2);
      expect(lines[0]).toMatchObject({ sellerId: shop, field: 'stockSheet', outcome: 'readable', firstCheck: true });
      expect(typeof lines[0].durationMs).toBe('number');
      expect(lines[1]).toMatchObject({ sellerId: shop, field: 'termsDoc', outcome: 'wrong_kind', firstCheck: false });
      info.mockRestore();
    });
  });

  describe('DELETE — remove a link', () => {
    it('AC-14: clears the three columns of that field only; Autopilot stays as it was', async () => {
      await resetShop({ stockSheetUrl: SHEET_URL, stockSheetFileId: SHEET_ID, stockSheetCheckedAt: OLD_CHECKED });

      const res = await del('terms-doc');

      expect(res.statusCode).toBe(200);
      expect(res.json().data).toMatchObject({
        enabled: true,
        termsDoc: { status: 'not_linked', url: null, checkedAt: null },
        stockSheet: { status: 'readable', url: SHEET_URL },
      });
      expect(await readShop()).toMatchObject({
        termsDocUrl: null,
        termsDocFileId: null,
        termsDocCheckedAt: null,
        stockSheetUrl: SHEET_URL,
        autopilotEnabled: true,
      });
      expect(checkLinkedFile).not.toHaveBeenCalled();
    });

    it('removing an empty field is a no-op 200', async () => {
      const res = await del('stock-sheet');
      expect(res.statusCode).toBe(200);
      expect(res.json().data.stockSheet).toEqual({ status: 'not_linked', url: null, checkedAt: null });
    });

    it('AC-07: not available → 403', async () => {
      env.AUTOPILOT_ROLLOUT = 'off';
      expect((await del('terms-doc')).statusCode).toBe(403);
      expect((await readShop()).termsDocUrl).toBe(OLD_DOC_URL);
    });

    it('AC-07: early access and the Shop not admitted → 403, nothing removed', async () => {
      env.AUTOPILOT_ROLLOUT = 'early_access';
      await resetShop({ autopilotAdmitted: false });
      const res = await del('terms-doc');
      expect(res.statusCode).toBe(403);
      expect(res.json().code).toBe('autopilot.not_available');
      expect(await readShop()).toMatchObject({ termsDocUrl: OLD_DOC_URL, termsDocFileId: 'oldDoc', termsDocCheckedAt: OLD_CHECKED });
    });

    it('401 without a token', async () => {
      expect((await del('terms-doc', {})).statusCode).toBe(401);
    });
  });
});
