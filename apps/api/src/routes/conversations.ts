import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { eq, and, desc, asc, conversations, messages, orders, sellers } from '@crm/db';
import { MetaService } from '../services/meta';
import { env } from '../config/env';
import { extractSellerFromRequest } from '../utils/jwt';

const sendMessageSchema = z.object({
  text: z.string().trim().min(1, 'Повідомлення не може бути порожнім'),
});

const createInvoiceSchema = z.object({
  amount: z.number().positive('Сума має бути більшою за 0'),
  description: z.string().trim().min(2, 'Опис має містити мінімум 2 символи'),
});

export const conversationRoutes: FastifyPluginAsync = async (fastify) => {
  const metaService = new MetaService(env.META_APP_SECRET);

  /**
   * GET /api/conversations
   * Список діалогів авторизованого продавця
   */
  fastify.get('/', async (request, reply) => {
    const authSeller = extractSellerFromRequest(request);
    if (!authSeller) {
      return reply.unauthorized('Необхідна авторизація через Instagram');
    }

    const dbConversations = await fastify.db
      .select()
      .from(conversations)
      .where(eq(conversations.sellerId, authSeller.sellerId))
      .orderBy(desc(conversations.lastMessageAt));

    return {
      data: dbConversations.map((c) => ({
        id: c.id,
        username: c.customerUsername || 'buyer',
        fullName: c.customerUsername || 'Покупець Instagram',
        avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(c.customerUsername || 'IG')}&background=312e81&color=fff&bold=true`,
        unread: 0,
        lastTime: new Date(c.lastMessageAt).toLocaleTimeString('uk-UA', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        lastMessageText: c.lastMessageText || '',
        isWithin24hWindow: c.isWithin24hWindow,
        isAutopilotEnabled: c.isAutopilotEnabled,
      })),
    };
  });

  /**
   * GET /api/conversations/:id/messages
   * Історія повідомлень конкретного діалогу авторизованого продавця
   */
  fastify.get('/:id/messages', async (request, reply) => {
    const authSeller = extractSellerFromRequest(request);
    if (!authSeller) {
      return reply.unauthorized('Необхідна авторизація через Instagram');
    }

    const { id } = request.params as { id: string };

    // Перевіряємо, що діалог належить саме цьому продавцю
    const [conv] = await fastify.db
      .select()
      .from(conversations)
      .where(and(eq(conversations.id, id), eq(conversations.sellerId, authSeller.sellerId)))
      .limit(1);

    if (!conv) {
      return reply.notFound('Діалог не знайдено');
    }

    const dbMessages = await fastify.db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, id))
      .orderBy(asc(messages.createdAt));

    const enrichedMessages = await Promise.all(
      dbMessages.map(async (m) => {
        let orderDetails = null;
        if (m.orderId) {
          const [foundOrder] = await fastify.db
            .select()
            .from(orders)
            .where(eq(orders.id, m.orderId))
            .limit(1);
          if (foundOrder) {
            orderDetails = {
              orderId: foundOrder.id,
              amount: Math.round(foundOrder.amount / 100),
              item: foundOrder.description || 'Товар',
              status: foundOrder.status,
            };
          }
        }

        return {
          id: m.id,
          sender: m.senderType === 'SELLER' ? 'seller' : 'customer',
          text: m.text,
          time: new Date(m.createdAt).toLocaleTimeString('uk-UA', {
            hour: '2-digit',
            minute: '2-digit',
          }),
          type: m.orderId ? 'invoice' : 'text',
          orderId: m.orderId || undefined,
          amount: orderDetails ? orderDetails.amount : undefined,
          item: orderDetails ? orderDetails.item : undefined,
          orderStatus: orderDetails ? orderDetails.status : undefined,
        };
      })
    );

    return { data: enrichedMessages };
  });

  /**
   * POST /api/conversations/:id/messages
   * Надсилання текстового повідомлення від продавця покупцю в Direct
   */
  fastify.post('/:id/messages', async (request, reply) => {
    const authSeller = extractSellerFromRequest(request);
    if (!authSeller) {
      return reply.unauthorized('Необхідна авторизація через Instagram');
    }

    const { id } = request.params as { id: string };
    const parseResult = sendMessageSchema.safeParse(request.body);

    if (!parseResult.success) {
      return reply.badRequest(parseResult.error.errors[0]?.message);
    }

    const { text } = parseResult.data;
    const now = new Date();
    const messageId = `msg_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    const [conv] = await fastify.db
      .select()
      .from(conversations)
      .where(and(eq(conversations.id, id), eq(conversations.sellerId, authSeller.sellerId)))
      .limit(1);

    if (!conv) {
      return reply.notFound('Діалог не знайдено');
    }

    const [seller] = await fastify.db
      .select()
      .from(sellers)
      .where(eq(sellers.id, authSeller.sellerId))
      .limit(1);

    // Зберігаємо повідомлення в БД
    await fastify.db.insert(messages).values({
      id: messageId,
      conversationId: conv.id,
      senderType: 'SELLER',
      text,
      createdAt: now,
    });

    await fastify.db
      .update(conversations)
      .set({
        lastMessageText: text,
        lastMessageAt: now,
      })
      .where(eq(conversations.id, conv.id));

    // Відправка через Meta Graph API
    const token = seller?.igAccessToken || 'mock-token';
    await metaService.sendDirectMessage(token, conv.customerIgId, text).catch((err) => {
      fastify.log.warn({ err: err.message }, 'Failed to send Meta Direct message');
    });

    return {
      id: messageId,
      sender: 'seller',
      text,
      time: now.toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' }),
      type: 'text',
    };
  });

  /**
   * POST /api/conversations/:id/invoice
   * Створення швидкого рахунку на оплату прямо з діалогу
   */
  fastify.post('/:id/invoice', async (request, reply) => {
    const authSeller = extractSellerFromRequest(request);
    if (!authSeller) {
      return reply.unauthorized('Необхідна авторизація через Instagram');
    }

    const { id } = request.params as { id: string };
    const parseResult = createInvoiceSchema.safeParse(request.body);

    if (!parseResult.success) {
      return reply.badRequest(parseResult.error.errors[0]?.message);
    }

    const { amount, description } = parseResult.data;
    const now = new Date();
    const orderSlug = 'k9' + Math.random().toString(36).substring(2, 6);
    const messageId = `msg_inv_${Date.now()}`;

    const [conv] = await fastify.db
      .select()
      .from(conversations)
      .where(and(eq(conversations.id, id), eq(conversations.sellerId, authSeller.sellerId)))
      .limit(1);

    if (!conv) {
      return reply.notFound('Діалог не знайдено');
    }

    const [seller] = await fastify.db
      .select()
      .from(sellers)
      .where(eq(sellers.id, authSeller.sellerId))
      .limit(1);

    // 1. Створюємо замовлення зі статусом DRAFT
    await fastify.db.insert(orders).values({
      id: orderSlug,
      sellerId: authSeller.sellerId,
      conversationId: conv.id,
      igRecipientId: conv.customerIgId,
      amount: Math.round(amount * 100), // в копійках
      description,
      status: 'DRAFT',
      createdAt: now,
      updatedAt: now,
    });

    // 2. Створюємо повідомлення з типом invoice
    await fastify.db.insert(messages).values({
      id: messageId,
      conversationId: conv.id,
      senderType: 'SELLER',
      text: `Рахунок на оплату: ${description} (${amount} грн)`,
      orderId: orderSlug,
      createdAt: now,
    });

    // 3. Оновлюємо останнє повідомлення в діалозі
    await fastify.db
      .update(conversations)
      .set({
        lastMessageText: `💳 Рахунок на ${amount} грн`,
        lastMessageAt: now,
      })
      .where(eq(conversations.id, conv.id));

    // 4. Відправка посилання на оплату в Instagram Direct
    const invoiceUrl = `https://pay.indirect.biz/${orderSlug}`;
    const invoiceMsg = `💳 Рахунок на оплату: ${description} (${amount} грн)\n👉 Оформити доставку та сплатити: ${invoiceUrl}`;
    const token = seller?.igAccessToken || 'mock-token';
    await metaService.sendDirectMessage(token, conv.customerIgId, invoiceMsg).catch((err) => {
      fastify.log.warn({ err: err.message }, 'Failed to send Meta Direct invoice message');
    });

    return {
      id: messageId,
      sender: 'seller',
      type: 'invoice',
      orderId: orderSlug,
      amount,
      item: description,
      orderStatus: 'DRAFT',
      time: now.toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' }),
    };
  });
};
