import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { eq, sellers } from '@crm/db';
import { env } from '../config/env';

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
   * Отримання поточних налаштувань інтеграцій продавця
   */
  fastify.get('/settings', async () => {
    const [seller] = await fastify.db.select().from(sellers).limit(1);

    const effectiveMonoToken = seller?.monoToken || env.MONO_TOKEN || '';
    const effectiveNpKey = seller?.npApiKey || env.NOVA_POSHTA_API_KEY || '';

    return {
      data: {
        igUsername: seller?.igUsername || 'linen_mood.ua',
        igConnected: true,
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
   * Оновлення ключів та адреси відправки продавця
   */
  fastify.put('/settings', async (request, reply) => {
    const parseResult = updateSettingsSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.badRequest(parseResult.error.errors[0]?.message);
    }

    const { monoToken, npApiKey, igAccessToken, igUserId, igUsername } = parseResult.data;

    let [seller] = await fastify.db.select().from(sellers).limit(1);

    if (seller) {
      await fastify.db
        .update(sellers)
        .set({
          monoToken: monoToken || seller.monoToken,
          npApiKey: npApiKey || seller.npApiKey,
          igAccessToken: igAccessToken || seller.igAccessToken,
          igUserId: igUserId || seller.igUserId,
          igUsername: igUsername || seller.igUsername,
          updatedAt: new Date(),
        })
        .where(eq(sellers.id, seller.id));
    } else {
      [seller] = await fastify.db
        .insert(sellers)
        .values({
          id: 'seller_default_1',
          email: 'shop@indirect.biz',
          igUsername: igUsername || 'indirect.demo.shop',
          igUserId: igUserId || '17841441917685449',
          igAccessToken: igAccessToken || undefined,
          monoToken: monoToken || env.MONO_TOKEN,
          npApiKey: npApiKey || env.NOVA_POSHTA_API_KEY,
        })
        .returning();
    }

    return {
      message: 'Налаштування успішно збережено',
      success: true,
    };
  });
};
