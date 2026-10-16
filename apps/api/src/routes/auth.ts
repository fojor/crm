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
    const redirectUri = (query.redirectUri || 'https://app.indirect.biz').replace(/\/$/, '');
    const scopes = [
      'instagram_business_basic',
      'instagram_business_manage_messages',
      'instagram_business_manage_comments',
    ].join(',');

    const authUrl =
      `https://api.instagram.com/oauth/authorize` +
      `?client_id=${encodeURIComponent(clientId)}` +
      `&redirect_uri=${encodeURIComponent(redirectUri)}` +
      `&response_type=code` +
      `&scope=${encodeURIComponent(scopes)}`;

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
      redirectUri = 'https://app.indirect.biz',
      callbackSearch = '',
      accessToken: directToken,
    } = parsed.data;
    const clientId = env.META_APP_ID || DEFAULT_IG_APP_ID;
    const clientSecret = env.META_APP_SECRET || '';

    let finalAccessToken = directToken || '';
    let oauthUserId = '';

    if (code && !finalAccessToken) {
      // Instagram іноді додає #_ в кінець authorization code
      const cleanCode = code.replace(/#_$/, '').trim();

      if (!clientSecret) {
        return reply.badRequest(
          'На сервері не налаштовано META_APP_SECRET (Секрет приложения Instagram). Додайте його в змінні середовища Coolify.'
        );
      }

      // Відновлюємо точний redirect_uri, який Instagram зберіг під час діалогу авторизації
      const baseRedirectUri = redirectUri.replace(/\/$/, '');
      let extraQuery = '';
      if (callbackSearch) {
        const rawSearch = callbackSearch.replace(/^\?/, '');
        const keptParts = rawSearch
          .split('&')
          .filter((part) => part && !part.startsWith('code='));
        if (keptParts.length > 0) {
          extraQuery = keptParts.join('&');
        }
      }

      let finalRedirectUri = extraQuery ? `${baseRedirectUri}?${extraQuery}` : baseRedirectUri;

      // Перевіряємо через 302-заголовок api.instagram.com, як саме він форматує redirect_uri
      try {
        const scopes = [
          'instagram_business_basic',
          'instagram_business_manage_messages',
          'instagram_business_manage_comments',
        ].join(',');
        const probeUrl =
          `https://api.instagram.com/oauth/authorize` +
          (extraQuery ? `?${extraQuery}&` : '?') +
          `client_id=${encodeURIComponent(clientId)}` +
          `&redirect_uri=${encodeURIComponent(baseRedirectUri)}` +
          `&response_type=code` +
          `&scope=${encodeURIComponent(scopes)}`;

        const probeRes = await fetch(probeUrl, { redirect: 'manual' });
        const locationHeader = probeRes.headers.get('location');
        if (locationHeader) {
          const locUrl = new URL(locationHeader, 'https://api.instagram.com');
          const rewritten = locUrl.searchParams.get('redirect_uri');
          if (rewritten) {
            // Якщо api.instagram.com додав чи не додав слеш перед query-параметрами, зберігаємо його точний формат
            if (!extraQuery) {
              finalRedirectUri = rewritten;
            } else {
              const rewrittenBase = rewritten.split('?')[0];
              finalRedirectUri = `${rewrittenBase}?${extraQuery}`;
            }
          }
        }
      } catch (probeErr) {
        fastify.log.warn({ probeErr }, 'Could not probe api.instagram.com redirect_uri format');
      }

      const formData = new URLSearchParams();
      formData.append('client_id', clientId);
      formData.append('client_secret', clientSecret);
      formData.append('grant_type', 'authorization_code');
      formData.append('redirect_uri', finalRedirectUri);
      formData.append('code', cleanCode);

      const tokenRes = await fetch('https://api.instagram.com/oauth/access_token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formData.toString(),
      });

      const tokenText = await tokenRes.text();
      if (!tokenRes.ok) {
        fastify.log.error(
          { status: tokenRes.status, body: tokenText, finalRedirectUri },
          'Instagram OAuth token exchange failed'
        );
        let errMsg = 'Не вдалося обміняти код авторизації Instagram';
        try {
          const errJson = JSON.parse(tokenText);
          errMsg = errJson.error_message || errJson.error?.message || errMsg;
        } catch {
          // ignore
        }
        return reply.badRequest(`${errMsg} [redirect_uri: ${finalRedirectUri}]`);
      }

      const tokenJson = JSON.parse(tokenText) as {
        access_token?: string;
        user_id?: string | number;
        data?: Array<{ access_token: string; user_id: string }>;
      };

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
};
