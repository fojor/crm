import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { eq, inArray, sellers, orders, conversations, messages } from '@crm/db';
import { env } from '../config/env';
import { extractSellerFromRequest } from '../utils/jwt';
import { NovaPoshtaService } from '../services/nova-poshta';
import { MonobankService } from '../services/monobank';
import { CheckboxService } from '../services/checkbox';

const updateSettingsSchema = z.object({
  monoToken: z.string().trim().optional(),
  npApiKey: z.string().trim().optional(),
  senderCity: z.string().trim().optional(),
  senderCityRef: z.string().trim().optional(),
  senderWarehouse: z.string().trim().optional(),
  senderWarehouseRef: z.string().trim().optional(),
  igAccessToken: z.string().trim().optional(),
  igUserId: z.string().trim().optional(),
  igUsername: z.string().trim().optional(),
  allowFullPrepayment: z.boolean().optional(),
  allowCod: z.boolean().optional(),
  codAdvanceAmount: z.number().min(0, 'Сума авансу не може бути меншою за 0').optional(),
  checkboxEnabled: z.boolean().optional(),
  checkboxLicenseKey: z.string().trim().optional(),
  checkboxCashierLogin: z.string().trim().optional(),
  checkboxCashierPin: z.string().trim().optional(),
});

const resolveNpSenderSchema = z.object({
  apiKey: z.string().trim().min(1, 'API-ключ обов’язковий'),
});

const validateMonoTokenSchema = z.object({
  token: z.string().trim().min(1, 'Токен обов’язковий'),
});

const validateCheckboxSchema = z.object({
  licenseKey: z.string().trim().min(1, 'Ліцензійний ключ каси обов’язковий'),
  cashierLogin: z.string().trim().optional(),
  cashierPin: z.string().trim().min(1, 'Пін-код або пароль обов’язковий'),
});

export const sellerRoutes: FastifyPluginAsync = async (fastify) => {
  /**
   * POST /api/seller/mono/validate-token
   * Перевірка валідності токена еквайрингу Monobank та отримання даних мерчанта
   */
  fastify.post('/mono/validate-token', async (request, reply) => {
    const authSeller = extractSellerFromRequest(request);
    if (!authSeller) {
      return reply.unauthorized('Необхідна авторизація через Instagram');
    }

    const parseResult = validateMonoTokenSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.badRequest(parseResult.error.errors[0]?.message);
    }

    const { token } = parseResult.data;
    const monoService = new MonobankService(token, fastify.redis);
    const details = await monoService.getMerchantDetails(token);

    if (!details) {
      return reply.badRequest('Недійсний токен еквайрингу Monobank (банк відхилив доступ)');
    }

    return {
      success: true,
      data: details,
    };
  });

  /**
   * POST /api/seller/checkbox/validate-credentials
   * Перевірка валідності каси Checkbox та доступності касира
   */
  fastify.post('/checkbox/validate-credentials', async (request, reply) => {
    const authSeller = extractSellerFromRequest(request);
    if (!authSeller) {
      return reply.unauthorized('Необхідна авторизація через Instagram');
    }

    const parseResult = validateCheckboxSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.badRequest(parseResult.error.errors[0]?.message);
    }

    const { licenseKey, cashierLogin, cashierPin } = parseResult.data;
    const checkboxService = new CheckboxService(undefined, fastify.redis);
    const cashierInfo = await checkboxService.validateCredentials({
      licenseKey,
      cashierLogin,
      cashierPin,
    });

    if (!cashierInfo) {
      return reply.badRequest('Недійсні дані каси Checkbox або невірний пін-код/пароль');
    }

    return {
      success: true,
      data: cashierInfo,
    };
  });

  /**
   * POST /api/seller/np/resolve-sender
   * Отримання профілю та авто-заповнення міста і відділення за введеним API-ключем Нової Пошти
   */
  fastify.post('/np/resolve-sender', async (request, reply) => {
    const authSeller = extractSellerFromRequest(request);
    if (!authSeller) {
      return reply.unauthorized('Необхідна авторизація через Instagram');
    }

    const parseResult = resolveNpSenderSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.badRequest(parseResult.error.errors[0]?.message);
    }

    const { apiKey } = parseResult.data;
    const npService = new NovaPoshtaService(apiKey, fastify.redis);
    const profile = await npService.getSenderProfile(apiKey);

    if (!profile) {
      return reply.badRequest('Недійсний API-ключ або помилка доступу до Нової Пошти');
    }

    return {
      success: true,
      data: {
        senderRef: profile.senderRef,
        contactSenderRef: profile.contactSenderRef,
        senderCityRef: profile.senderCityRef || '',
        senderCityName: profile.senderCityName || '',
        senderWarehouseRef: profile.senderWarehouseRef || '',
        senderWarehouseName: profile.senderWarehouseName || '',
      },
    };
  });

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
    const hasSellerNp = Boolean(
      seller.npApiKey &&
      seller.npApiKey.trim() &&
      seller.senderCity &&
      seller.senderCity.trim() &&
      seller.senderWarehouse &&
      seller.senderWarehouse.trim()
    );
    const hasCheckbox = Boolean(
      seller.checkboxLicenseKey &&
      seller.checkboxLicenseKey.trim() &&
      seller.checkboxCashierPin &&
      seller.checkboxCashierPin.trim()
    );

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
        senderCity: seller.senderCity || '',
        senderCityRef: seller.npDefaultCityRef || '',
        senderWarehouse: seller.senderWarehouse || '',
        senderWarehouseRef: seller.senderWarehouseRef || '',
        allowFullPrepayment: seller.allowFullPrepayment ?? true,
        allowCod: seller.allowCod ?? false,
        codAdvanceAmount: seller.codAdvanceAmount ?? 0,
        checkboxEnabled: seller.checkboxEnabled ?? false,
        checkboxConnected: hasCheckbox,
        checkboxLicenseKeyMasked: seller.checkboxLicenseKey
          ? seller.checkboxLicenseKey.substring(0, 8) + '••••••••••••••••'
          : '',
        checkboxCashierLogin: seller.checkboxCashierLogin || '',
        checkboxCashierName: seller.checkboxCashierName || '',
        hasCheckboxPin: Boolean(seller.checkboxCashierPin),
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

    const {
      monoToken,
      npApiKey,
      senderCity,
      senderCityRef,
      senderWarehouse,
      senderWarehouseRef,
      igAccessToken,
      igUserId,
      igUsername,
      allowFullPrepayment,
      allowCod,
      codAdvanceAmount,
      checkboxEnabled,
      checkboxLicenseKey,
      checkboxCashierLogin,
      checkboxCashierPin,
    } = parseResult.data;

    const [seller] = await fastify.db
      .select()
      .from(sellers)
      .where(eq(sellers.id, authSeller.sellerId))
      .limit(1);

    if (!seller) {
      return reply.notFound('Профіль продавця не знайдено');
    }

    const effectiveFull = allowFullPrepayment !== undefined ? allowFullPrepayment : (seller.allowFullPrepayment ?? true);
    const effectiveCod = allowCod !== undefined ? allowCod : (seller.allowCod ?? false);
    if (!effectiveFull && !effectiveCod) {
      return reply.badRequest('Оберіть хоча б один спосіб оплати');
    }

    const updateData: Record<string, any> = {
      updatedAt: new Date(),
    };

    if (monoToken !== undefined) {
      const trimmedMono = monoToken ? monoToken.trim() : '';
      if (trimmedMono && !trimmedMono.includes('••••')) {
        const monoService = new MonobankService(trimmedMono, fastify.redis);
        const details = await monoService.getMerchantDetails(trimmedMono);
        if (!details) {
          return reply.badRequest('Недійсний токен еквайрингу Monobank (банк відхилив доступ)');
        }
        updateData.monoToken = trimmedMono;
      } else if (!trimmedMono) {
        updateData.monoToken = null;
      }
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
            if (senderCityRef === undefined && profile.senderCityRef) {
              updateData.npDefaultCityRef = profile.senderCityRef;
            }
            if (senderCity === undefined && profile.senderCityName) {
              updateData.senderCity = profile.senderCityName;
            }
            if (senderWarehouseRef === undefined && profile.senderWarehouseRef) {
              updateData.senderWarehouseRef = profile.senderWarehouseRef;
            }
            if (senderWarehouse === undefined && profile.senderWarehouseName) {
              updateData.senderWarehouse = profile.senderWarehouseName;
            }
          }
        } catch (err: any) {
          fastify.log.warn({ err: err.message }, 'Failed to fetch Nova Poshta sender profile on settings save');
        }
      } else {
        updateData.npApiKey = null;
        updateData.npSenderRef = null;
        updateData.npContactSenderRef = null;
        updateData.npDefaultCityRef = null;
        updateData.senderCity = null;
        updateData.senderWarehouse = null;
        updateData.senderWarehouseRef = null;
      }
    }

    if (senderCity !== undefined) updateData.senderCity = senderCity || null;
    if (senderCityRef !== undefined) updateData.npDefaultCityRef = senderCityRef || null;
    if (senderWarehouse !== undefined) updateData.senderWarehouse = senderWarehouse || null;
    if (senderWarehouseRef !== undefined) updateData.senderWarehouseRef = senderWarehouseRef || null;

    if (igAccessToken !== undefined) updateData.igAccessToken = igAccessToken || null;
    if (igUserId !== undefined) updateData.igUserId = igUserId || null;
    if (igUsername !== undefined) updateData.igUsername = igUsername || null;

    if (allowFullPrepayment !== undefined) updateData.allowFullPrepayment = allowFullPrepayment;
    if (allowCod !== undefined) updateData.allowCod = allowCod;
    if (codAdvanceAmount !== undefined) updateData.codAdvanceAmount = Math.max(0, Math.round(codAdvanceAmount));

    if (checkboxEnabled !== undefined) {
      updateData.checkboxEnabled = checkboxEnabled;
    }
    if (checkboxLicenseKey !== undefined) {
      const trimmedKey = checkboxLicenseKey.trim();
      if (trimmedKey && !trimmedKey.includes('••••')) {
        updateData.checkboxLicenseKey = trimmedKey;
      } else if (!trimmedKey) {
        updateData.checkboxLicenseKey = null;
      }
    }
    if (checkboxCashierLogin !== undefined) {
      updateData.checkboxCashierLogin = checkboxCashierLogin.trim() || null;
    }
    if (checkboxCashierPin !== undefined) {
      const trimmedPin = checkboxCashierPin.trim();
      if (trimmedPin && !trimmedPin.includes('••••')) {
        updateData.checkboxCashierPin = trimmedPin;
      } else if (!trimmedPin) {
        updateData.checkboxCashierPin = null;
      }
    }

    await fastify.db
      .update(sellers)
      .set(updateData)
      .where(eq(sellers.id, seller.id));

    return {
      message: 'Налаштування успішно збережено',
      success: true,
    };
  });

  /**
   * DELETE /api/seller/account
   * Повне видалення акаунту продавця та очищення всіх пов'язаних даних
   */
  fastify.delete('/account', async (request, reply) => {
    const authSeller = extractSellerFromRequest(request);
    if (!authSeller) {
      return reply.unauthorized('Необхідна авторизація через Instagram');
    }

    const sellerId = authSeller.sellerId;

    const [seller] = await fastify.db
      .select()
      .from(sellers)
      .where(eq(sellers.id, sellerId))
      .limit(1);

    if (!seller) {
      return reply.notFound('Профіль продавця не знайдено');
    }

    try {
      fastify.log.info({ sellerId, igUsername: seller.igUsername }, 'Starting full account deletion');

      // 1. Отримуємо ID усіх діалогів продавця
      const sellerConversations = await fastify.db
        .select({ id: conversations.id })
        .from(conversations)
        .where(eq(conversations.sellerId, sellerId));

      const convIds = sellerConversations.map((c) => c.id);

      // 2. Явно видаляємо всі повідомлення у цих діалогах
      if (convIds.length > 0) {
        await fastify.db.delete(messages).where(inArray(messages.conversationId, convIds));
      }

      // 3. Видаляємо всі замовлення продавця
      await fastify.db.delete(orders).where(eq(orders.sellerId, sellerId));

      // 4. Видаляємо діалоги продавця
      await fastify.db.delete(conversations).where(eq(conversations.sellerId, sellerId));

      // 5. Видаляємо профіль продавця з бази (разом із токенами npApiKey, monoToken, igAccessToken)
      await fastify.db.delete(sellers).where(eq(sellers.id, sellerId));

      // 6. Очищаємо пов'язаний кеш у Redis
      if (fastify.redis) {
        await fastify.redis.del(`seller:${sellerId}:session`).catch(() => {});
        await fastify.redis.del(`seller:${sellerId}:settings`).catch(() => {});
        await fastify.redis.del(`seller:${sellerId}:token`).catch(() => {});
      }

      fastify.log.info({ sellerId }, 'Seller account and related data successfully purged');

      return {
        success: true,
        message: 'Акаунт, токени та всі повʼязані дані успішно видалено',
      };
    } catch (err: any) {
      fastify.log.error({ err, sellerId }, 'Failed to delete seller account');
      return reply.internalServerError(`Помилка видалення акаунта: ${err?.message || 'DB Error'}`);
    }
  });
};
