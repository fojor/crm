import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { eq, and, desc, asc, conversations, messages, orders, sellers } from '@crm/db';
import { MetaService } from '../services/meta';
import { broadcastSellerEvent } from '../services/events';
import { env } from '../config/env';
import { extractSellerFromRequest } from '../utils/jwt';

const sendMessageSchema = z.object({
  text: z.string().trim().min(1, 'Повідомлення не може бути порожнім'),
});

const createInvoiceSchema = z.object({
  amount: z.number().positive('Сума має бути більшою за 0'),
  description: z.string().trim().min(2, 'Опис має містити мінімум 2 символи'),
  autoCreateTtn: z.boolean().optional().default(true),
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

    const [seller] = await fastify.db
      .select()
      .from(sellers)
      .where(eq(sellers.id, authSeller.sellerId))
      .limit(1);

    const dbConversations = await fastify.db
      .select()
      .from(conversations)
      .where(eq(conversations.sellerId, authSeller.sellerId))
      .orderBy(desc(conversations.lastMessageAt));

    const conversationsWithAvatars = await Promise.all(
      dbConversations.map(async (c) => {
        let avatar = c.customerAvatar;
        if (!avatar && seller?.igAccessToken && !seller.igAccessToken.startsWith('mock-')) {
          try {
            const baseHost = seller.igAccessToken.startsWith('IG')
              ? 'https://graph.instagram.com'
              : 'https://graph.facebook.com';
            const res = await fetch(
              `${baseHost}/v21.0/${c.customerIgId}?fields=username,name,profile_pic&access_token=${seller.igAccessToken}`
            );
            if (res.ok) {
              const data = (await res.json()) as { username?: string; profile_pic?: string };
              if (data.profile_pic) {
                avatar = data.profile_pic;
                await fastify.db
                  .update(conversations)
                  .set({
                    customerAvatar: avatar,
                    ...(data.username ? { customerUsername: data.username } : {}),
                  })
                  .where(eq(conversations.id, c.id));
              }
            }
          } catch {
            // ignore
          }
        }

        const fallback = `https://ui-avatars.com/api/?name=${encodeURIComponent(c.customerUsername || 'IG')}&background=312e81&color=fff&bold=true`;

        return {
          id: c.id,
          username: c.customerUsername || 'buyer',
          fullName: c.customerUsername || 'Покупець Instagram',
          avatar: avatar || fallback,
          unread: c.unreadCount || 0,
          lastTime: new Date(c.lastMessageAt).toLocaleTimeString('uk-UA', {
            hour: '2-digit',
            minute: '2-digit',
          }),
          lastMessageText: c.lastMessageText || '',
          isWithin24hWindow: c.isWithin24hWindow,
          isAutopilotEnabled: c.isAutopilotEnabled,
        };
      })
    );

    return {
      data: conversationsWithAvatars,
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

    // Дедуплікація та очищення повідомлень
    const filteredDbMessages = dbMessages.filter((m, _idx, arr) => {
      const text = m.text?.trim() || '';

      // Прибираємо фейкові повідомлення клієнта про Apple Pay
      if (
        m.senderType !== 'SELLER' &&
        (text.includes('Apple Pay') || text.includes('Оплату успішно здійснено'))
      ) {
        return false;
      }

      // Прибираємо старі системні заглушки "Рахунок на оплату: ..." без посилань
      const hasLink = /(?:https?:\/\/)?pay\.(?:indirect|mbnk)\.biz/i.test(text);
      const isStub = /^💳?\s*Рахунок на оплату:\s*.+$/i.test(text) && !hasLink;

      if (isStub) {
        const hasFullMsg = arr.some(
          (other) =>
            other.id !== m.id &&
            other.text &&
            /(?:https?:\/\/)?pay\.(?:indirect|mbnk)\.biz/i.test(other.text) &&
            (!m.orderId || other.orderId === m.orderId || other.text.includes(m.orderId))
        );
        if (hasFullMsg) return false;
      }

      // Дедуплікуємо повідомлення продавця про отриману оплату
      const isPaidConfirm =
        m.senderType === 'SELLER' &&
        text.includes('Оплату') &&
        text.includes('отримано');
      if (isPaidConfirm) {
        const hasLaterPaidConfirm = arr.slice(_idx + 1).some((other) => {
          const otherText = other.text?.trim() || '';
          return (
            other.senderType === 'SELLER' &&
            otherText.includes('Оплату') &&
            otherText.includes('отримано')
          );
        });
        if (hasLaterPaidConfirm) return false;
      }

      return true;
    });

    const enrichedMessages = await Promise.all(
      filteredDbMessages.map(async (m) => {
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

        const hasLinkInText = /(?:https?:\/\/)?pay\.(?:indirect|mbnk)\.biz/i.test(m.text || '');
        let textToReturn = hasLinkInText
          ? m.text
          : m.orderId
          ? `💳 Рахунок на оплату: ${orderDetails?.item || 'Замовлення'}${orderDetails?.amount ? ` (${orderDetails.amount} грн)` : ''}\n👉 Оформити доставку та сплатити: https://pay.indirect.biz/${m.orderId}`
          : m.text;

        if (textToReturn && textToReturn.includes('Відправка сьогодні')) {
          textToReturn = textToReturn
            .replace(/\s*Відправка сьогодні\.?/gi, '')
            .trim();
        }

        return {
          id: m.id,
          sender: m.senderType === 'SELLER' ? 'seller' : 'customer',
          text: textToReturn,
          reaction: m.reaction || undefined,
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

    // Спершу відправляємо в Instagram Direct для отримання офіційного MID від Meta
    const token = seller?.igAccessToken || 'mock-token';
    let messageId = `msg_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    try {
      const metaRes = await metaService.sendDirectMessage(token, conv.customerIgId, text);
      if (metaRes?.messageId) {
        messageId = metaRes.messageId;
      }
    } catch (err: any) {
      fastify.log.warn({ err: err.message }, 'Failed to send Meta Direct message');
    }

    // Зберігаємо повідомлення в БД з офіційним MID (або надійним fallback ID)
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

    const timeStr = now.toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });

    // Оповіщаємо всі підключені сесії продавця через WebSocket
    await broadcastSellerEvent({
      type: 'NEW_MESSAGE',
      sellerId: authSeller.sellerId,
      data: {
        conversationId: conv.id,
        message: {
          id: messageId,
          sender: 'seller',
          text,
          time: timeStr,
          type: 'text',
        },
      },
    });

    await broadcastSellerEvent({
      type: 'CONVERSATION_UPDATED',
      sellerId: authSeller.sellerId,
      data: {
        conversationId: conv.id,
        lastMessageText: text,
        lastTime: timeStr,
      },
    });

    return {
      id: messageId,
      sender: 'seller',
      text,
      time: timeStr,
      type: 'text',
    };
  });

  /**
   * POST /api/conversations/:id/read
   * Позначення діалогу як прочитаного
   */
  fastify.post('/:id/read', async (request, reply) => {
    const authSeller = extractSellerFromRequest(request);
    if (!authSeller) {
      return reply.unauthorized('Необхідна авторизація через Instagram');
    }

    const { id } = request.params as { id: string };

    await fastify.db
      .update(conversations)
      .set({ unreadCount: 0 })
      .where(and(eq(conversations.id, id), eq(conversations.sellerId, authSeller.sellerId)));

    await broadcastSellerEvent({
      type: 'CONVERSATION_UPDATED',
      sellerId: authSeller.sellerId,
      data: {
        conversationId: id,
        unread: 0,
      },
    });

    return { success: true, conversationId: id, unread: 0 };
  });

  /**
   * POST /api/conversations/:id/reactions
   * Встановлення або скасування emoji-реакції на повідомлення через JSON body
   */
  fastify.post('/:id/reactions', async (request, reply) => {
    const authSeller = extractSellerFromRequest(request);
    if (!authSeller) {
      return reply.unauthorized('Необхідна авторизація через Instagram');
    }

    const { id } = request.params as { id: string };
    const { messageId, reaction } = (request.body as { messageId?: string; reaction?: string }) || {};

    if (!messageId) {
      return reply.badRequest('Поле messageId обов’язкове');
    }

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

    const emojiReaction = reaction && reaction.trim().length > 0 ? reaction.trim() : null;

    // Оновлюємо в базі даних
    await fastify.db
      .update(messages)
      .set({ reaction: emojiReaction })
      .where(eq(messages.id, messageId));

    // Відправляємо в Instagram Send API
    const token = seller?.igAccessToken || 'mock-token';
    await metaService
      .sendReaction(token, conv.customerIgId, messageId, emojiReaction || undefined)
      .catch((err) => {
        fastify.log.warn({ err: err.message }, 'Failed to send Meta reaction');
      });

    await broadcastSellerEvent({
      type: 'MESSAGE_REACTION_UPDATED',
      sellerId: authSeller.sellerId,
      data: {
        conversationId: id,
        messageId,
        reaction: emojiReaction,
      },
    });

    return { success: true, messageId, reaction: emojiReaction };
  });

  /**
   * POST /api/conversations/:id/messages/:messageId/reaction
   * Встановлення або скасування emoji-реакції на повідомлення (застарілий шлях для сумісності)
   */
  fastify.post('/:id/messages/:messageId/reaction', async (request, reply) => {
    const authSeller = extractSellerFromRequest(request);
    if (!authSeller) {
      return reply.unauthorized('Необхідна авторизація через Instagram');
    }

    const { id, messageId } = request.params as { id: string; messageId: string };
    const { reaction } = (request.body as { reaction?: string }) || {};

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

    const emojiReaction = reaction && reaction.trim().length > 0 ? reaction.trim() : null;

    await fastify.db
      .update(messages)
      .set({ reaction: emojiReaction })
      .where(eq(messages.id, messageId));

    const token = seller?.igAccessToken || 'mock-token';
    await metaService
      .sendReaction(token, conv.customerIgId, messageId, emojiReaction || undefined)
      .catch((err) => {
        fastify.log.warn({ err: err.message }, 'Failed to send Meta reaction');
      });

    await broadcastSellerEvent({
      type: 'MESSAGE_REACTION_UPDATED',
      sellerId: authSeller.sellerId,
      data: {
        conversationId: id,
        messageId,
        reaction: emojiReaction,
      },
    });

    return { success: true, messageId, reaction: emojiReaction };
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

    const { amount, description, autoCreateTtn } = parseResult.data;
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

    if (!seller?.monoToken || !seller.monoToken.trim()) {
      return reply.badRequest('Для створення посилання на оплату необхідно налаштувати API-ключ Monobank');
    }

    // 1. Створюємо замовлення зі статусом DRAFT
    await fastify.db.insert(orders).values({
      id: orderSlug,
      sellerId: authSeller.sellerId,
      conversationId: conv.id,
      igRecipientId: conv.customerIgId,
      amount: Math.round(amount * 100), // в копійках
      description,
      status: 'DRAFT',
      metadata: { autoCreateTtn: autoCreateTtn ?? true },
      createdAt: now,
      updatedAt: now,
    });

    // 2. Створюємо повідомлення з посиланням на оплату
    const invoiceUrl = `https://pay.indirect.biz/${orderSlug}`;
    const invoiceMsg = `💳 Рахунок на оплату: ${description} (${amount} грн)\n👉 Оформити доставку та сплатити: ${invoiceUrl}`;

    await fastify.db.insert(messages).values({
      id: messageId,
      conversationId: conv.id,
      senderType: 'SELLER',
      text: invoiceMsg,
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
    const token = seller?.igAccessToken || 'mock-token';
    await metaService.sendDirectMessage(token, conv.customerIgId, invoiceMsg).catch((err) => {
      fastify.log.warn({ err: err.message }, 'Failed to send Meta Direct invoice message');
    });

    const timeStr = now.toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });

    await broadcastSellerEvent({
      type: 'NEW_MESSAGE',
      sellerId: authSeller.sellerId,
      data: {
        conversationId: conv.id,
        message: {
          id: messageId,
          sender: 'seller',
          type: 'invoice',
          orderId: orderSlug,
          amount,
          item: description,
          orderStatus: 'DRAFT',
          time: timeStr,
          text: invoiceMsg,
        },
      },
    });

    await broadcastSellerEvent({
      type: 'CONVERSATION_UPDATED',
      sellerId: authSeller.sellerId,
      data: {
        conversationId: conv.id,
        lastMessageText: `💳 Рахунок на ${amount} грн`,
        lastTime: timeStr,
      },
    });

    await broadcastSellerEvent({
      type: 'ORDER_UPDATED',
      sellerId: authSeller.sellerId,
      data: {
        orderId: orderSlug,
        status: 'DRAFT',
      },
    });

    return {
      id: messageId,
      sender: 'seller',
      type: 'invoice',
      orderId: orderSlug,
      amount,
      item: description,
      orderStatus: 'DRAFT',
      time: timeStr,
      text: invoiceMsg,
    };
  });
};
