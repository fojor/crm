import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { eq, sellers } from '@crm/db';
import { env } from '../config/env';
import { extractSellerFromRequest } from '../utils/jwt';
import { NovaPoshtaService } from '../services/nova-poshta';

const updateSettingsSchema = z.object({
  monoToken: z.string().trim().optional(),
  npApiKey: z.string().trim().optional(),
  senderCity: z.string().trim().optional(),
  senderWarehouse: z.string().trim().optional(),
  igAccessToken: z.string().trim().optional(),
  igUserId: z.string().trim().optional(),
  igUsername: z.string().trim().optional(),
});

export const sellerRoutes: FastifyPluginAsync = async (fastify) => {
  /**
   * GET /api/seller/settings
   * Отримання поточних налаштувань інтеграцій авторизованого продавця
   */
  fastify.get('/settings', async (request, reply) => {
    const authSeller = extractSellerFromRequest(request);
    if (!authSeller) {
      return reply.unauthorized('Необхідна авторизація через Instagram');
    }

    const [seller] = await fastify.db
      .select()
      .from(sellers)
      .where(eq(sellers.id, authSeller.sellerId))
      .limit(1);

    if (!seller) {
      return reply.notFound('Профіль продавця не знайдено');
    }

    const hasSellerMono = Boolean(seller.monoToken && seller.monoToken.trim());
    const hasSellerNp = Boolean(seller.npApiKey && seller.npApiKey.trim());

    return {
      data: {
        igUsername: seller.igUsername || authSeller.igUsername,
        igConnected: Boolean(seller.igAccessToken),
        monoConnected: hasSellerMono,
        monoTokenMasked: seller.monoToken
          ? seller.monoToken.substring(0, 8) + '••••••••••••••••'
          : '',
        npConnected: hasSellerNp,
        npApiKeyMasked: seller.npApiKey
          ? seller.npApiKey.substring(0, 8) + '••••••••••••••••'
          : '',
        senderCity: 'Київ',
        senderWarehouse: 'Відділення №42 (вул. Саксаганського, 119)',
      },
    };
  });

  /**
   * PUT /api/seller/settings
   * Оновлення ключів та адреси відправки авторизованого продавця
   */
  fastify.put('/settings', async (request, reply) => {
    const authSeller = extractSellerFromRequest(request);
    if (!authSeller) {
      return reply.unauthorized('Необхідна авторизація через Instagram');
    }

    const parseResult = updateSettingsSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.badRequest(parseResult.error.errors[0]?.message);
    }

    const { monoToken, npApiKey, igAccessToken, igUserId, igUsername } = parseResult.data;

    const [seller] = await fastify.db
      .select()
      .from(sellers)
      .where(eq(sellers.id, authSeller.sellerId))
      .limit(1);

    if (!seller) {
      return reply.notFound('Профіль продавця не знайдено');
    }

    const updateData: Record<string, any> = {
      updatedAt: new Date(),
    };

    if (monoToken !== undefined) {
      updateData.monoToken = monoToken ? monoToken : null;
    }

    if (npApiKey !== undefined) {
      if (npApiKey) {
        updateData.npApiKey = npApiKey;
        try {
          const npService = new NovaPoshtaService(npApiKey, fastify.redis);
          const profile = await npService.getSenderProfile(npApiKey);
          if (profile) {
            updateData.npSenderRef = profile.senderRef;
            updateData.npContactSenderRef = profile.contactSenderRef;
            updateData.npDefaultCityRef = profile.senderCityRef;
          }
        } catch (err: any) {
          fastify.log.warn({ err: err.message }, 'Failed to fetch Nova Poshta sender profile on settings save');
        }
      } else {
        updateData.npApiKey = null;
        updateData.npSenderRef = null;
        updateData.npContactSenderRef = null;
        updateData.npDefaultCityRef = null;
      }
    }

    if (igAccessToken !== undefined) updateData.igAccessToken = igAccessToken || null;
    if (igUserId !== undefined) updateData.igUserId = igUserId || null;
    if (igUsername !== undefined) updateData.igUsername = igUsername || null;

    await fastify.db
      .update(sellers)
      .set(updateData)
      .where(eq(sellers.id, seller.id));

    return {
      message: 'Налаштування успішно збережено',
      success: true,
    };
  });
};
