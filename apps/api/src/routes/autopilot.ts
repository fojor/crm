import { FastifyPluginAsync, FastifyReply } from 'fastify';
import { STATUS_CODES } from 'http';
import { z } from 'zod';
import { eq, sellers, Seller } from '@crm/db';
import { env } from '../config/env';
import { extractSellerFromRequest } from '../utils/jwt';
import { isAutopilotAvailable } from '../services/autopilot';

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
};
