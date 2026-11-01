import { FastifyPluginAsync, FastifyReply } from 'fastify';
import { STATUS_CODES } from 'http';
import { z } from 'zod';
import { eq, sellers, Seller } from '@crm/db';
import { env } from '../config/env';
import { extractSellerFromRequest } from '../utils/jwt';
import { isAutopilotAvailable } from '../services/autopilot';
import { parseGoogleLink, checkLinkedFile, GoogleFileKind } from '../services/google-files';

type ErrorCode =
  | 'auth.unauthorized'
  | 'request.invalid_body'
  | 'seller.not_found'
  | 'autopilot.not_available'
  | 'autopilot.instagram_disconnected'
  | 'autopilot.wrong_kind'
  | 'autopilot.not_shared'
  | 'autopilot.cannot_check';

const enabledChangeSchema = z.object({ enabled: z.boolean() }).strict();
const linkedFileChangeSchema = z.object({ url: z.string().trim().min(1).max(2048) }).strict();

type LinkedFileField = 'termsDoc' | 'stockSheet';

/** Path segment → card field, file kind and the three columns written together (ADR-0004). */
const LINKED_FILES: Record<string, { field: LinkedFileField; kind: GoogleFileKind; wrongKindMessage: string }> = {
  'terms-doc': { field: 'termsDoc', kind: 'doc', wrongKindMessage: 'Це поле приймає посилання на Google Документ' },
  'stock-sheet': { field: 'stockSheet', kind: 'sheet', wrongKindMessage: 'Це поле приймає посилання на Google Таблицю' },
};

function fileColumns(field: LinkedFileField, url: string | null, fileId: string | null, checkedAt: Date | null) {
  return field === 'termsDoc'
    ? { termsDocUrl: url, termsDocFileId: fileId, termsDocCheckedAt: checkedAt }
    : { stockSheetUrl: url, stockSheetFileId: fileId, stockSheetCheckedAt: checkedAt };
}

const NOT_SHARED_MESSAGE = 'Файл недоступний. Відкрийте доступ «Усі, хто має посилання — читач» і збережіть ще раз';
const CANNOT_CHECK_MESSAGE = 'Не вдалося перевірити файл зараз. Спробуйте ще раз за хвилину';

/** Error body of the Autopilot routes: { statusCode, code, error, message, details? }. */
export function sendError(
  reply: FastifyReply,
  statusCode: number,
  code: ErrorCode,
  message: string,
  details?: Record<string, string>
) {
  return reply
    .status(statusCode)
    .send({ statusCode, code, error: STATUS_CODES[statusCode], message, ...(details ? { details } : {}) });
}

function linkedFile(url: string | null, checkedAt: Date | null) {
  return url
    ? { status: 'readable' as const, url, checkedAt: checkedAt ? checkedAt.toISOString() : null }
    : { status: 'not_linked' as const, url: null, checkedAt: null };
}

/** The card is derived from the Shop row alone (ADR-0004). */
export function toAutopilotCard(seller: Seller) {
  return {
    available: true as const,
    enabled: seller.autopilotEnabled,
    instagramConnected: Boolean(seller.igAccessToken),
    termsDoc: linkedFile(seller.termsDocUrl, seller.termsDocCheckedAt),
    stockSheet: linkedFile(seller.stockSheetUrl, seller.stockSheetCheckedAt),
  };
}

export const autopilotRoutes: FastifyPluginAsync = async (fastify) => {
  /** The signed-in Seller's own Shop row — no Autopilot request carries a Shop id (AC-06). */
  async function loadOwnShop(request: Parameters<typeof extractSellerFromRequest>[0], reply: FastifyReply) {
    const authSeller = extractSellerFromRequest(request);
    if (!authSeller) {
      sendError(reply, 401, 'auth.unauthorized', 'Необхідна авторизація через Instagram');
      return null;
    }
    const [seller] = await fastify.db.select().from(sellers).where(eq(sellers.id, authSeller.sellerId)).limit(1);
    if (!seller) {
      sendError(reply, 404, 'seller.not_found', 'Профіль продавця не знайдено');
      return null;
    }
    return seller;
  }

  /**
   * GET /api/seller/autopilot
   * Стан картки Автопілота або { available: false }
   */
  fastify.get('/', async (request, reply) => {
    const seller = await loadOwnShop(request, reply);
    if (!seller) return reply;

    if (!isAutopilotAvailable(env.AUTOPILOT_ROLLOUT, seller.autopilotAdmitted)) {
      return { data: { available: false } };
    }
    return { data: toAutopilotCard(seller) };
  });

  /**
   * PUT /api/seller/autopilot/enabled
   * Увімкнення / вимкнення Автопілота — пише лише sellers.autopilot_enabled (AC-04)
   */
  fastify.put('/enabled', async (request, reply) => {
    const seller = await loadOwnShop(request, reply);
    if (!seller) return reply;

    const parseResult = enabledChangeSchema.safeParse(request.body);
    if (!parseResult.success) {
      return sendError(reply, 400, 'request.invalid_body', 'Некоректні дані запиту');
    }
    if (!isAutopilotAvailable(env.AUTOPILOT_ROLLOUT, seller.autopilotAdmitted)) {
      return sendError(reply, 403, 'autopilot.not_available', 'Автопілот недоступний для цього магазину');
    }

    const { enabled } = parseResult.data;
    if (enabled && !seller.igAccessToken) {
      return sendError(reply, 409, 'autopilot.instagram_disconnected', 'Спочатку підключіть Instagram-акаунт');
    }

    const [updated] = await fastify.db
      .update(sellers)
      .set({ autopilotEnabled: enabled, updatedAt: new Date() })
      .where(eq(sellers.id, seller.id))
      .returning();
    return { data: toAutopilotCard(updated) };
  });

  /**
   * PUT /api/seller/autopilot/files/:file
   * Збереження посилання на Документ умов / Таблицю залишків після перевірки доступу (ADR-0006)
   */
  fastify.put<{ Params: { file: string } }>('/files/:file', async (request, reply) => {
    const seller = await loadOwnShop(request, reply);
    if (!seller) return reply;

    const target = LINKED_FILES[request.params.file];
    const parseResult = linkedFileChangeSchema.safeParse(request.body);
    if (!target || !parseResult.success) {
      return sendError(reply, 400, 'request.invalid_body', 'Некоректні дані запиту');
    }
    if (!isAutopilotAvailable(env.AUTOPILOT_ROLLOUT, seller.autopilotAdmitted)) {
      return sendError(reply, 403, 'autopilot.not_available', 'Автопілот недоступний для цього магазину');
    }

    const { field, kind } = target;
    const url = parseResult.data.url;
    const started = Date.now();
    // console, not fastify.log: the line feeds the KPI and must survive the 'warn' level (sad §8)
    const logCheck = (outcome: string) =>
      console.info(
        '[GoogleFiles]',
        JSON.stringify({
          sellerId: seller.id,
          field,
          outcome,
          firstCheck: !(field === 'termsDoc' ? seller.termsDocUrl : seller.stockSheetUrl),
          durationMs: Date.now() - started,
        })
      );

    const parsed = parseGoogleLink(url, kind);
    if (!parsed.ok) {
      logCheck('wrong_kind');
      return sendError(reply, 400, 'autopilot.wrong_kind', target.wrongKindMessage, { field, expected: parsed.expected });
    }

    const outcome = await checkLinkedFile(fastify.redis, seller.id, kind, parsed.fileId);
    logCheck(outcome.status);

    if (outcome.status === 'not_shared') {
      return sendError(reply, 422, 'autopilot.not_shared', NOT_SHARED_MESSAGE, { field });
    }
    if (outcome.status === 'cannot_check') {
      if (outcome.reason === 'rate_limited') {
        reply.header('Retry-After', String(60 - (Math.floor(Date.now() / 1000) % 60)));
        return sendError(reply, 429, 'autopilot.cannot_check', CANNOT_CHECK_MESSAGE, { field, reason: outcome.reason });
      }
      return sendError(reply, 503, 'autopilot.cannot_check', CANNOT_CHECK_MESSAGE, { field, reason: outcome.reason });
    }

    const [updated] = await fastify.db
      .update(sellers)
      .set({ ...fileColumns(field, url, parsed.fileId, new Date()), updatedAt: new Date() })
      .where(eq(sellers.id, seller.id))
      .returning();
    return { data: toAutopilotCard(updated) };
  });

  /**
   * DELETE /api/seller/autopilot/files/:file
   * Видалення посилання — очищує три колонки цього файлу, перемикач не змінюється (AC-14)
   */
  fastify.delete<{ Params: { file: string } }>('/files/:file', async (request, reply) => {
    const seller = await loadOwnShop(request, reply);
    if (!seller) return reply;

    const target = LINKED_FILES[request.params.file];
    if (!target) {
      return sendError(reply, 400, 'request.invalid_body', 'Некоректні дані запиту');
    }
    if (!isAutopilotAvailable(env.AUTOPILOT_ROLLOUT, seller.autopilotAdmitted)) {
      return sendError(reply, 403, 'autopilot.not_available', 'Автопілот недоступний для цього магазину');
    }

    const isLinked = target.field === 'termsDoc' ? seller.termsDocUrl : seller.stockSheetUrl;
    if (!isLinked) return { data: toAutopilotCard(seller) };

    const [updated] = await fastify.db
      .update(sellers)
      .set({ ...fileColumns(target.field, null, null, null), updatedAt: new Date() })
      .where(eq(sellers.id, seller.id))
      .returning();
    return { data: toAutopilotCard(updated) };
  });
};
