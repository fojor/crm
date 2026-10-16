import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { eq, desc, asc, conversations, messages, orders, sellers } from '@crm/db';
import { MetaService } from '../services/meta';
import { env } from '../config/env';

const sendMessageSchema = z.object({
  text: z.string().trim().min(1, 'Повідомлення не може бути порожнім'),
});

const createInvoiceSchema = z.object({
  amount: z.number().positive('Сума має бути більшою за 0'),
  description: z.string().trim().min(2, 'Опис має містити мінімум 2 символи'),
});

// Демо-чати за замовчуванням (відповідають proto/app.html)
const DEFAULT_DEMO_CHATS = [
  {
    id: 'chat_1',
    customerIgId: 'cust_olena',
    customerUsername: 'olena_koval',
    fullName: 'Олена Коваль',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&h=100&fit=crop&crop=faces',
    unread: 1,
    lastTime: '14:24',
    messages: [
      { senderType: 'CUSTOMER', text: 'Добрий день! Підкажіть, лляна сорочка в бежевому кольорі розміру L ще є в наявності?', time: '14:20' },
      { senderType: 'SELLER', text: 'Вітаю! Так, якраз залишилася одна остання одиниця на складі.', time: '14:22' },
      { senderType: 'CUSTOMER', text: 'Чудово! Хочу оформити замовлення.', time: '14:24' }
    ]
  },
  {
    id: 'chat_2',
    customerIgId: 'cust_yaroslav',
    customerUsername: 'yaroslav_m',
    fullName: 'Ярослав Мельник',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&h=100&fit=crop&crop=faces',
    unread: 0,
    lastTime: '13:10',
    messages: [
      { senderType: 'CUSTOMER', text: 'Дякую, щойно отримав повідомлення з ТТН!', time: '13:10' }
    ]
  },
  {
    id: 'chat_3',
    customerIgId: 'cust_marta',
    customerUsername: 'marta_v',
    fullName: 'Марта Василенко',
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&h=100&fit=crop&crop=faces',
    unread: 0,
    lastTime: 'Вчора',
    messages: [
      { senderType: 'CUSTOMER', text: 'А чи буде поставка чорних штанів наступного тижня?', time: 'Вчора' }
    ]
  }
];

export const conversationRoutes: FastifyPluginAsync = async (fastify) => {
  const metaService = new MetaService(env.META_APP_SECRET);

  /**
   * GET /api/conversations
   * Список усіх діалогів продавця
   */
  fastify.get('/', async () => {
    let dbConversations = await fastify.db
      .select()
      .from(conversations)
      .orderBy(desc(conversations.lastMessageAt));

    // Якщо база ще порожня, повертаємо початкові демо-діалоги
    if (dbConversations.length === 0) {
      return {
        data: DEFAULT_DEMO_CHATS.map((c) => ({
          id: c.id,
          username: c.customerUsername,
          fullName: c.fullName,
          avatar: c.avatar,
          unread: c.unread,
          lastTime: c.lastTime,
          lastMessageText: c.messages[c.messages.length - 1]?.text || '',
          isWithin24hWindow: true,
          isAutopilotEnabled: false,
        })),
      };
    }

    return {
      data: dbConversations.map((c) => ({
        id: c.id,
        username: c.customerUsername || 'buyer',
        fullName: c.customerUsername || 'Покупець Instagram',
        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&h=100&fit=crop&crop=faces',
        unread: 0,
        lastTime: new Date(c.lastMessageAt).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' }),
        lastMessageText: c.lastMessageText || '',
        isWithin24hWindow: c.isWithin24hWindow,
        isAutopilotEnabled: c.isAutopilotEnabled,
      })),
    };
  });

  /**
   * GET /api/conversations/:id/messages
   * Історія повідомлень конкретного діалогу
   */
  fastify.get('/:id/messages', async (request, reply) => {
    const { id } = request.params as { id: string };

    const dbMessages = await fastify.db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, id))
      .orderBy(asc(messages.createdAt));

    if (dbMessages.length === 0) {
      // Перевіряємо, чи це один з демо-чатів
      const demoChat = DEFAULT_DEMO_CHATS.find((c) => c.id === id);
      if (demoChat) {
        return {
          data: demoChat.messages.map((m, idx) => ({
            id: `msg_demo_${id}_${idx}`,
            sender: m.senderType === 'SELLER' ? 'seller' : 'customer',
            text: m.text,
            time: m.time,
            type: 'text',
          })),
        };
      }
    }

    // Для кожного повідомлення з orderId підтягуємо інформацію про рахунок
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
          time: new Date(m.createdAt).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' }),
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
    const { id } = request.params as { id: string };
    const parseResult = sendMessageSchema.safeParse(request.body);

    if (!parseResult.success) {
      return reply.badRequest(parseResult.error.errors[0]?.message);
    }

    const { text } = parseResult.data;
    const now = new Date();
    const messageId = `msg_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    // Знаходимо діалог у БД (або створюємо, якщо це демо-чат)
    let [conv] = await fastify.db
      .select()
      .from(conversations)
      .where(eq(conversations.id, id))
      .limit(1);

    if (!conv) {
      // Створюємо або знаходимо дефолтного продавця
      let [seller] = await fastify.db.select().from(sellers).limit(1);
      if (!seller) {
        [seller] = await fastify.db
          .insert(sellers)
          .values({
            id: 'seller_demo',
            email: 'demo@instapay.ua',
            igUsername: 'linen_mood.ua',
          })
          .returning();
      }

      const demo = DEFAULT_DEMO_CHATS.find((c) => c.id === id);
      [conv] = await fastify.db
        .insert(conversations)
        .values({
          id,
          sellerId: seller.id,
          customerIgId: demo ? demo.customerIgId : `cust_${id}`,
          customerUsername: demo ? demo.customerUsername : id,
          lastMessageText: text,
          lastMessageAt: now,
        })
        .returning();
    }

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
    const [seller] = await fastify.db
      .select()
      .from(sellers)
      .where(eq(sellers.id, conv.sellerId))
      .limit(1);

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
    const { id } = request.params as { id: string };
    const parseResult = createInvoiceSchema.safeParse(request.body);

    if (!parseResult.success) {
      return reply.badRequest(parseResult.error.errors[0]?.message);
    }

    const { amount, description } = parseResult.data;
    const now = new Date();
    const orderSlug = 'k9' + Math.random().toString(36).substring(2, 6);
    const messageId = `msg_inv_${Date.now()}`;

    // Перевіряємо наявність продавця та діалогу
    let [seller] = await fastify.db.select().from(sellers).limit(1);
    if (!seller) {
      [seller] = await fastify.db
        .insert(sellers)
        .values({
          id: 'seller_demo',
          email: 'demo@instapay.ua',
          igUsername: 'linen_mood.ua',
        })
        .returning();
    }

    let [conv] = await fastify.db
      .select()
      .from(conversations)
      .where(eq(conversations.id, id))
      .limit(1);

    if (!conv) {
      const demo = DEFAULT_DEMO_CHATS.find((c) => c.id === id);
      [conv] = await fastify.db
        .insert(conversations)
        .values({
          id,
          sellerId: seller.id,
          customerIgId: demo ? demo.customerIgId : `cust_${id}`,
          customerUsername: demo ? demo.customerUsername : id,
          lastMessageText: `💳 Рахунок на ${amount} грн`,
          lastMessageAt: now,
        })
        .returning();
    }

    // 1. Створюємо замовлення зі статусом DRAFT
    await fastify.db.insert(orders).values({
      id: orderSlug,
      sellerId: seller.id,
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

    // Відправка посилання на оплату в Instagram Direct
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
