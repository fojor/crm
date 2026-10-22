import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { eq, or, sellers, conversations } from '@crm/db';
import { env } from '../config/env';
import { signJwt, extractSellerFromRequest } from '../utils/jwt';

const DEFAULT_IG_APP_ID = '28993465816942067';

const callbackSchema = z.object({
  code: z.string().trim().optional(),
  redirectUri: z.string().trim().optional(),
  callbackSearch: z.string().trim().optional(),
  accessToken: z.string().trim().optional(),
});

export const authRoutes: FastifyPluginAsync = async (fastify) => {
  /**
   * GET /api/auth/instagram/url
   * Формує URL для Instagram Business Login (OAuth)
   */
  fastify.get('/instagram/url', async (request) => {
    const query = request.query as { redirectUri?: string };
    const clientId = env.META_APP_ID || DEFAULT_IG_APP_ID;
    const baseUri = query.redirectUri || 'https://app.indirect.biz/';
    const redirectUri = baseUri.endsWith('/') ? baseUri : `${baseUri}/`;
    const scopes = [
      'instagram_business_basic',
      'instagram_business_manage_messages',
      'instagram_business_manage_comments',
    ].join(',');

    const authUrl =
      `https://api.instagram.com/oauth/authorize` +
      `?enable_fb_login=0` +
      `&force_authentication=1` +
      `&client_id=${encodeURIComponent(clientId)}` +
      `&redirect_uri=${encodeURIComponent(redirectUri)}` +
      `&response_type=code` +
      `&scope=${encodeURIComponent(scopes)}#weblink`;

    return { url: authUrl, clientId, redirectUri };
  });

  /**
   * POST /api/auth/instagram/callback
   * Обмінює OAuth code (або маркер доступу) на сесію продавця (JWT)
   */
  fastify.post('/instagram/callback', async (request, reply) => {
    const parsed = callbackSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.badRequest('Некоректні параметри авторизації');
    }

    const {
      code,
      redirectUri = 'https://app.indirect.biz/',
      accessToken: directToken,
    } = parsed.data;
    const clientId = env.META_APP_ID || DEFAULT_IG_APP_ID;
    const clientSecret = env.META_APP_SECRET || '';

    let finalAccessToken = directToken || '';
    let oauthUserId = '';

    if (code && !finalAccessToken) {
      // Instagram додає #_ або #weblink в кінець authorization code
      const cleanCode = code.split('#')[0].trim();

      if (!clientSecret) {
        return reply.badRequest(
          'На сервері не налаштовано META_APP_SECRET (Секрет приложения Instagram). Додайте його в змінні середовища Coolify.'
        );
      }

      // Перевіряємо обидва варіанти (зі слешем та без слеша) для виключення несумісності
      const normalized = redirectUri.replace(/\/$/, '');
      const candidateUris = [`${normalized}/`, normalized];

      let tokenJson: {
        access_token?: string;
        user_id?: string | number;
        data?: Array<{ access_token: string; user_id: string }>;
      } | null = null;
      let lastErrText = '';
      let successfulUri = candidateUris[0];

      for (const uri of candidateUris) {
        // Спроба 1: application/x-www-form-urlencoded
        const formData = new URLSearchParams();
        formData.append('client_id', clientId);
        formData.append('client_secret', clientSecret);
        formData.append('grant_type', 'authorization_code');
        formData.append('redirect_uri', uri);
        formData.append('code', cleanCode);

        let tokenRes = await fetch('https://api.instagram.com/oauth/access_token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: formData.toString(),
        });

        // Спроба 2: multipart/form-data (якщо urlencoded не прийнято)
        if (!tokenRes.ok) {
          const mpForm = new FormData();
          mpForm.append('client_id', clientId);
          mpForm.append('client_secret', clientSecret);
          mpForm.append('grant_type', 'authorization_code');
          mpForm.append('redirect_uri', uri);
          mpForm.append('code', cleanCode);

          const mpRes = await fetch('https://api.instagram.com/oauth/access_token', {
            method: 'POST',
            body: mpForm,
          });
          if (mpRes.ok) {
            tokenRes = mpRes;
          }
        }

        const tokenText = await tokenRes.text();
        if (tokenRes.ok) {
          try {
            tokenJson = JSON.parse(tokenText);
            successfulUri = uri;
            break;
          } catch {
            // continue
          }
        } else {
          lastErrText = tokenText;
        }
      }

      if (!tokenJson) {
        fastify.log.error(
          { body: lastErrText, candidateUris },
          'Instagram OAuth token exchange failed for all candidates'
        );
        let errMsg = 'Не вдалося обміняти код авторизації Instagram';
        try {
          const errParsed = JSON.parse(lastErrText);
          errMsg = errParsed.error_message || errParsed.error?.message || errMsg;
        } catch {
          // ignore
        }
        return reply.badRequest(`${errMsg} [tried: ${candidateUris.join(', ')}]`);
      }
      const shortToken = tokenJson.access_token || tokenJson.data?.[0]?.access_token || '';
      oauthUserId = String(tokenJson.user_id || tokenJson.data?.[0]?.user_id || '');

      if (!shortToken) {
        return reply.badRequest('Instagram не повернув маркер доступу');
      }

      finalAccessToken = shortToken;

      // Обмін короткоживучого маркера на довгоживучий (60 днів)
      try {
        const longUrl =
          `https://graph.instagram.com/access_token` +
          `?grant_type=ig_exchange_token` +
          `&client_secret=${encodeURIComponent(clientSecret)}` +
          `&access_token=${encodeURIComponent(shortToken)}`;
        const longRes = await fetch(longUrl);
        if (longRes.ok) {
          const longJson = (await longRes.json()) as { access_token?: string };
          if (longJson.access_token) {
            finalAccessToken = longJson.access_token;
          }
        }
      } catch (err) {
        fastify.log.warn({ err }, 'Could not exchange for long-lived Instagram token, using short-lived token');
      }
    }

    if (!finalAccessToken) {
      return reply.badRequest('Відсутній код авторизації або маркер доступу');
    }

    // Отримуємо профіль бізнес-акаунта продавця в Instagram Graph API
    const profileUrl =
      `https://graph.instagram.com/v21.0/me` +
      `?fields=id,user_id,username,name,account_type,profile_picture_url` +
      `&access_token=${encodeURIComponent(finalAccessToken)}`;

    const profileRes = await fetch(profileUrl);
    const profileText = await profileRes.text();

    if (!profileRes.ok) {
      fastify.log.error({ status: profileRes.status, body: profileText }, 'Failed to fetch Instagram profile');
      return reply.badRequest('Не вдалося отримати профіль Instagram за маркером доступу');
    }

    const profile = JSON.parse(profileText) as {
      id?: string;
      user_id?: string;
      username?: string;
      name?: string;
      profile_picture_url?: string;
    };

    // user_id — це Instagram Business Account ID, який приходить у Webhook entry.id
    const igUserId = String(profile.user_id || oauthUserId || profile.id || '');
    const igUsername = profile.username || `shop_${igUserId.slice(-4)}`;

    if (!igUserId) {
      return reply.badRequest('Не вдалося визначити ID Instagram-акаунта');
    }

    // Автоматично підписуємо бізнес-акаунт на вебхуки повідомлень
    try {
      await fetch(
        `https://graph.instagram.com/v21.0/me/subscribed_apps?subscribed_fields=messages&access_token=${encodeURIComponent(finalAccessToken)}`,
        { method: 'POST' }
      );
    } catch {
      // ignore
    }

    // Шукаємо існуючого продавця за igUserId або igUsername
    const existingSellers = await fastify.db
      .select()
      .from(sellers)
      .where(or(eq(sellers.igUserId, igUserId), eq(sellers.igUsername, igUsername)));

    let seller = existingSellers[0];

    if (seller) {
      const [updated] = await fastify.db
        .update(sellers)
        .set({
          igUserId,
          igUsername,
          igAccessToken: finalAccessToken,
          updatedAt: new Date(),
        })
        .where(eq(sellers.id, seller.id))
        .returning();
      seller = updated;
    } else {
      const newSellerId = `seller_${igUserId}`;
      const [inserted] = await fastify.db
        .insert(sellers)
        .values({
          id: newSellerId,
          email: `${igUsername}@instagram.indirect.biz`,
          igUserId,
          igUsername,
          igAccessToken: finalAccessToken,
        })
        .returning();
      seller = inserted;
    }

    // Очищуємо старі синтетичні/відлуння тестові діалоги, якщо вони залишились
    await fastify.db
      .delete(conversations)
      .where(
        or(
          eq(conversations.id, 'conv_seller_demo_test_buyer_real'),
          eq(conversations.id, 'conv_seller_demo_2316021025907027')
        )
      )
      .catch(() => {});

    // Оновлюємо нікнейми існуючих діалогів продавця, де стояв технічний user_XXXX
    const sellerConvs = await fastify.db
      .select()
      .from(conversations)
      .where(eq(conversations.sellerId, seller.id));

    for (const conv of sellerConvs) {
      if (!conv.customerUsername || conv.customerUsername.startsWith('user_')) {
        try {
          const custRes = await fetch(
            `https://graph.instagram.com/v21.0/${conv.customerIgId}?fields=username,name&access_token=${encodeURIComponent(finalAccessToken)}`
          );
          if (custRes.ok) {
            const custProfile = (await custRes.json()) as { username?: string };
            if (custProfile.username) {
              await fastify.db
                .update(conversations)
                .set({ customerUsername: custProfile.username })
                .where(eq(conversations.id, conv.id));
            }
          }
        } catch {
          // ignore
        }
      }
    }

    const jwtToken = signJwt({
      sellerId: seller.id,
      igUserId: seller.igUserId || igUserId,
      igUsername: seller.igUsername || igUsername,
    });

    return {
      token: jwtToken,
      seller: {
        id: seller.id,
        igUserId: seller.igUserId || igUserId,
        igUsername: seller.igUsername || igUsername,
        name: profile.name || seller.igUsername || igUsername,
        avatar: profile.profile_picture_url || null,
      },
    };
  });

  /**
   * GET /api/auth/me
   * Перевірка поточної сесії продавця
   */
  fastify.get('/me', async (request, reply) => {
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
      return reply.unauthorized('Профіль продавця не знайдено');
    }

    return {
      seller: {
        id: seller.id,
        igUserId: seller.igUserId,
        igUsername: seller.igUsername,
      },
    };
  });

  /**
   * POST /api/auth/dev-login
   * Швидкий локальний вхід для розробки та тестування (без зовнішнього Meta OAuth)
   */
  fastify.post('/dev-login', async (request, reply) => {
    if (env.NODE_ENV === 'production') {
      return reply.forbidden('Доступно лише в режимі розробки');
    }

    const defaultDevId = 'seller_demo';
    let [seller] = await fastify.db
      .select()
      .from(sellers)
      .where(eq(sellers.id, defaultDevId))
      .limit(1);

    if (!seller) {
      const [inserted] = await fastify.db
        .insert(sellers)
        .values({
          id: defaultDevId,
          email: 'shop@linen.ua',
          igUserId: 'dev_ig_user_1',
          igUsername: 'linen_mood.ua',
          monoToken: env.MONO_TOKEN || null,
          npApiKey: env.NOVA_POSHTA_API_KEY || null,
          senderCity: "Кам'янець-Подільський",
          npDefaultCityRef: 'db5c8914-391c-11dd-90d9-001a92567626',
          senderWarehouse: 'Відділення №1: вул. Князів Коріатовичів (ран. Чкалова), 25/1',
          senderWarehouseRef: '6bbda3ea-e1c2-11e3-8c4a-0050568002cf',
        })
        .returning();
      seller = inserted;
    } else if (seller.npApiKey && !seller.senderCity) {
      await fastify.db
        .update(sellers)
        .set({
          senderCity: "Кам'янець-Подільський",
          npDefaultCityRef: 'db5c8914-391c-11dd-90d9-001a92567626',
          senderWarehouse: 'Відділення №1: вул. Князів Коріатовичів (ран. Чкалова), 25/1',
          senderWarehouseRef: '6bbda3ea-e1c2-11e3-8c4a-0050568002cf',
        })
        .where(eq(sellers.id, defaultDevId));
      seller.senderCity = "Кам'янець-Подільський";
      seller.npDefaultCityRef = 'db5c8914-391c-11dd-90d9-001a92567626';
      seller.senderWarehouse = 'Відділення №1: вул. Князів Коріатовичів (ран. Чкалова), 25/1';
      seller.senderWarehouseRef = '6bbda3ea-e1c2-11e3-8c4a-0050568002cf';
    }

    const token = signJwt({
      sellerId: seller.id,
      igUserId: seller.igUserId || 'dev_ig_user_1',
      igUsername: seller.igUsername || 'linen_mood.ua',
    });

    return {
      token,
      seller: {
        id: seller.id,
        igUserId: seller.igUserId || 'dev_ig_user_1',
        igUsername: seller.igUsername || 'linen_mood.ua',
        name: seller.igUsername || 'linen_mood.ua',
        avatar: null,
      },
    };
  });
};
