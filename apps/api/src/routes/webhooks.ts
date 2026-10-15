import { FastifyPluginAsync } from 'fastify';
import { eq, orders } from '@crm/db';
import { MonobankService, MonobankWebhookPayload } from '../services/monobank';
import { env } from '../config/env';

export const webhookRoutes: FastifyPluginAsync = async (fastify) => {
  const monoService = new MonobankService(env.MONO_TOKEN, fastify.redis);

  /**
   * Обробник результату оплати від Monobank Acquiring
   */
  fastify.post('/monobank', async (request, reply) => {
    const rawBody = (request as any).rawBody as Buffer | undefined;
    const signature = request.headers['x-sign'] as string | undefined;

    // 1. Верифікація криптографічного підпису (якщо налаштовано токен)
    if (env.MONO_TOKEN) {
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

    // 2. Успішна оплата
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

      // 3. Відправка події в чергу BullMQ для створення ТТН і сповіщення в Direct
      // (Черга підхоплює задачу асинхронно у воркері)
      if ((fastify as any).orderQueue) {
        await (fastify as any).orderQueue.add('create-ttn-and-notify', {
          orderId: order.id,
        });
      }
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
};
