import { FastifyPluginAsync } from 'fastify';
import { eq, orders, sellers, conversations } from '@crm/db';
import { MonobankService, MonobankWebhookPayload } from '../services/monobank';
import { MetaService, MetaWebhookPayload } from '../services/meta';
import { broadcastSellerEvent } from '../services/events';
import { env } from '../config/env';

export const webhookRoutes: FastifyPluginAsync = async (fastify) => {
  const monoService = new MonobankService(env.MONO_TOKEN, fastify.redis);
  const metaService = new MetaService(env.META_APP_SECRET);

  /**
   * 1. Meta Webhook Challenge Check (GET /api/webhooks/meta)
   * Викликається Meta при реєстрації вебхука
   */
  fastify.get('/meta', async (request, reply) => {
    const query = request.query as Record<string, any>;
    const mode = query['hub.mode'] || query.hub?.mode;
    const verifyToken = query['hub.verify_token'] || query.hub?.verify_token;
    const challenge = query['hub.challenge'] || query.hub?.challenge;

    fastify.log.info({ mode, verifyToken }, 'Meta webhook verification request received');

    if (mode === 'subscribe' && verifyToken === env.META_VERIFY_TOKEN) {
      fastify.log.info('Meta webhook verification token matched successfully');
      return reply.status(200).header('Content-Type', 'text/plain').send(challenge);
    }

    fastify.log.warn('Meta webhook verification failed: token mismatch');
    return reply.status(403).send('Forbidden: Verification token mismatch');
  });

  /**
   * 2. Meta Webhook Event Ingestion (POST /api/webhooks/meta)
   * Прийом подій (нові повідомлення Direct). Відповідає 200 OK за < 50мс та скидає в BullMQ
   */
  fastify.post('/meta', async (request, reply) => {
    const rawBody = (request as any).rawBody as Buffer | undefined;
    const signature = request.headers['x-hub-signature-256'] as string | undefined;

    // Верифікація криптографічного HMAC SHA256 підпису
    let signatureValid = true;
    if (env.META_APP_SECRET && signature && rawBody) {
      signatureValid = metaService.verifyWebhookSignature(rawBody, signature, env.META_APP_SECRET);
      if (!signatureValid) {
        fastify.log.warn('Meta webhook HMAC signature mismatch (check Parent vs Instagram App Secret)');
      }
    }

    const payload = request.body as MetaWebhookPayload;
    fastify.log.info({ object: payload?.object, entries: payload?.entry?.length, signatureValid }, 'Received Meta webhook event');

    // Зберігаємо останні 20 подій у Redis для діагностики
    if (fastify.redis) {
      await fastify.redis
        .lpush(
          'meta:webhook:logs',
          JSON.stringify({
            receivedAt: new Date().toISOString(),
            signaturePresent: Boolean(signature),
            signatureValid,
            payload,
          })
        )
        .catch(() => {});
      await fastify.redis.ltrim('meta:webhook:logs', 0, 19).catch(() => {});
    }

    // Відправляємо подію у фонову чергу BullMQ для швидкої відповіді < 50 мс
    await fastify.metaQueue.add('incoming-event', payload);

    return reply.status(200).send('EVENT_RECEIVED');
  });

  /**
   * Діагностика останніх отриманих вебхуків Meta (GET /api/webhooks/meta/logs)
   */
  fastify.get('/meta/logs', async () => {
    if (!fastify.redis) {
      return { logs: [] };
    }
    const rawLogs = await fastify.redis.lrange('meta:webhook:logs', 0, 19).catch(() => []);
    return {
      logs: rawLogs.map((item) => {
        try {
          return JSON.parse(item);
        } catch {
          return item;
        }
      }),
    };
  });

  /**
   * 3. Обробник результату оплати від Monobank Acquiring (POST /api/webhooks/monobank)
   */
  fastify.post('/monobank', async (request, reply) => {
    const rawBody = (request as any).rawBody as Buffer | undefined;
    const signature = request.headers['x-sign'] as string | undefined;

    // Верифікація криптографічного підпису (якщо налаштовано токен та не тестове середовище)
    if (env.MONO_TOKEN && env.NODE_ENV !== 'test') {
      if (!signature || !rawBody) {
        fastify.log.warn('Monobank webhook missing signature or raw body');
        return reply.unauthorized('Missing X-Sign signature');
      }

      const pubKey = await monoService.getPublicKey(env.MONO_TOKEN);
      if (!pubKey) {
        fastify.log.error('Failed to obtain Monobank public key');
        return reply.internalServerError('Failed to fetch public key');
      }

      const isValid = monoService.verifyWebhookSignature(rawBody, signature, pubKey);
      if (!isValid) {
        fastify.log.warn('Invalid Monobank signature');
        return reply.unauthorized('Invalid webhook signature');
      }
    }

    const payload = request.body as MonobankWebhookPayload;
    fastify.log.info(
      `Received Monobank webhook for order ${payload.reference}, status: ${payload.status}`
    );

    // Шукаємо замовлення за нашим ID (reference)
    const [order] = await fastify.db
      .select()
      .from(orders)
      .where(eq(orders.id, payload.reference))
      .limit(1);

    if (!order) {
      fastify.log.warn(`Order not found for reference: ${payload.reference}`);
      return { status: 'ignored', reason: 'order_not_found' };
    }

    // Захист від подвійних спрацьовувань (Ідемпотентність)
    if (order.status === 'PAID') {
      fastify.log.info(`Order ${order.id} is already marked as PAID`);
      return { status: 'already_processed' };
    }

    // Успішна оплата
    if (payload.status === 'success') {
      await fastify.db
        .update(orders)
        .set({
          status: 'PAID',
          paymentId: payload.invoiceId,
          updatedAt: new Date(),
        })
        .where(eq(orders.id, order.id));

      fastify.log.info(`Order ${order.id} successfully updated to PAID`);

      await broadcastSellerEvent({
        type: 'ORDER_UPDATED',
        sellerId: order.sellerId,
        data: {
          orderId: order.id,
          status: 'PAID',
        },
      });

      // Відправка події в чергу BullMQ для створення ТТН і сповіщення в Direct
      await fastify.orderQueue.add('create-ttn-and-notify', {
        orderId: order.id,
      });
    } else if (payload.status === 'failure' || payload.status === 'expired') {
      await fastify.db
        .update(orders)
        .set({
          status: 'FAILED',
          paymentId: payload.invoiceId,
          updatedAt: new Date(),
        })
        .where(eq(orders.id, order.id));
    }

    return { status: 'ok' };
  });

  /**
   * 4. Meta User Data Deletion Callback (POST /api/webhooks/meta/data-deletion)
   * Викликається Meta, коли користувач видаляє додаток через Facebook App Settings та запитує видалення даних.
   */
  fastify.post('/meta/data-deletion', async (request, reply) => {
    const body = (request.body || {}) as Record<string, any>;
    const query = (request.query || {}) as Record<string, any>;
    const signedRequest = body.signed_request || query.signed_request;

    let userId: string | undefined;

    if (signedRequest) {
      const data = metaService.parseSignedRequest(signedRequest, env.META_APP_SECRET);
      if (data && data.user_id) {
        userId = String(data.user_id);
      }
    }

    const confirmationCode = `del_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

    if (userId) {
      fastify.log.info({ userId, confirmationCode }, 'Received Meta User Data Deletion request');

      const [seller] = await fastify.db
        .select()
        .from(sellers)
        .where(eq(sellers.igUserId, userId))
        .limit(1);

      if (seller) {
        await fastify.db.delete(orders).where(eq(orders.sellerId, seller.id));
        await fastify.db.delete(conversations).where(eq(conversations.sellerId, seller.id));
        await fastify.db.delete(sellers).where(eq(sellers.id, seller.id));

        if (fastify.redis) {
          await fastify.redis.del(`seller:${seller.id}:session`).catch(() => {});
          await fastify.redis.del(`seller:${seller.id}:settings`).catch(() => {});
        }
      }
    }

    // Відповідно до стандарту Meta повертаємо URL перевірки статусу та confirmation_code
    return reply.status(200).send({
      url: `https://indirect.biz/data-deletion?code=${confirmationCode}`,
      confirmation_code: confirmationCode,
    });
  });

  /**
   * 5. Meta Deauthorize Callback (POST /api/webhooks/meta/deauthorize)
   * Викликається Meta, коли користувач відкликає доступ додатку у Facebook
   */
  fastify.post('/meta/deauthorize', async (request, reply) => {
    const body = (request.body || {}) as Record<string, any>;
    const query = (request.query || {}) as Record<string, any>;
    const signedRequest = body.signed_request || query.signed_request;

    if (signedRequest) {
      const data = metaService.parseSignedRequest(signedRequest, env.META_APP_SECRET);
      if (data && data.user_id) {
        const userId = String(data.user_id);
        fastify.log.info({ userId }, 'Meta app deauthorized for user, clearing access token');

        await fastify.db
          .update(sellers)
          .set({ igAccessToken: null, updatedAt: new Date() })
          .where(eq(sellers.igUserId, userId));
      }
    }

    return reply.status(200).send({ success: true });
  });
};
