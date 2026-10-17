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

    const effectiveMonoToken = seller.monoToken || env.MONO_TOKEN || '';
    const effectiveNpKey = seller.npApiKey || env.NOVA_POSHTA_API_KEY || '';

    return {
      data: {
        igUsername: seller.igUsername || authSeller.igUsername,
        igConnected: Boolean(seller.igAccessToken),
        monoConnected: Boolean(effectiveMonoToken),
        monoTokenMasked: effectiveMonoToken
          ? effectiveMonoToken.substring(0, 8) + '••••••••••••••••'
          : '',
        npConnected: Boolean(effectiveNpKey),
        npApiKeyMasked: effectiveNpKey
          ? effectiveNpKey.substring(0, 8) + '••••••••••••••••'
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

    const effectiveApiKey = npApiKey || seller.npApiKey;
    let npSenderRef = seller.npSenderRef;
    let npContactSenderRef = seller.npContactSenderRef;
    let npDefaultCityRef = seller.npDefaultCityRef;

    // Якщо ключ оновлено або профілю ще немає в базі, автоматично отримуємо дані відправника з Нової Пошти
    if (effectiveApiKey && (!npSenderRef || npApiKey)) {
      try {
        const npService = new NovaPoshtaService(effectiveApiKey, fastify.redis);
        const profile = await npService.getSenderProfile(effectiveApiKey);
        if (profile) {
          npSenderRef = profile.senderRef;
          npContactSenderRef = profile.contactSenderRef;
          npDefaultCityRef = profile.senderCityRef;
        }
      } catch (err: any) {
        fastify.log.warn({ err: err.message }, 'Failed to fetch Nova Poshta sender profile on settings save');
      }
    }

    await fastify.db
      .update(sellers)
      .set({
        monoToken: monoToken || seller.monoToken,
        npApiKey: npApiKey || seller.npApiKey,
        npSenderRef: npSenderRef || seller.npSenderRef,
        npContactSenderRef: npContactSenderRef || seller.npContactSenderRef,
        npDefaultCityRef: npDefaultCityRef || seller.npDefaultCityRef,
        igAccessToken: igAccessToken || seller.igAccessToken,
        igUserId: igUserId || seller.igUserId,
        igUsername: igUsername || seller.igUsername,
        updatedAt: new Date(),
      })
      .where(eq(sellers.id, seller.id));

    return {
      message: 'Налаштування успішно збережено',
      success: true,
    };
  });
};
