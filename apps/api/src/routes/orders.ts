import { FastifyPluginAsync } from 'fastify';
import { eq, and, desc, orders, messages, conversations } from '@crm/db';
import { extractSellerFromRequest } from '../utils/jwt';
import { broadcastSellerEvent } from '../services/events';

export const orderRoutes: FastifyPluginAsync = async (fastify) => {
  /**
   * GET /api/orders
   * Отримання реєстру замовлень авторизованого продавця з можливістю фільтрації за статусом
   */
  fastify.get('/', async (request, reply) => {
    const authSeller = extractSellerFromRequest(request);
    if (!authSeller) {
      return reply.unauthorized('Необхідна авторизація через Instagram');
    }

    const { status } = request.query as { status?: string };

    const dbOrders = await fastify.db
      .select()
      .from(orders)
      .where(eq(orders.sellerId, authSeller.sellerId))
      .orderBy(desc(orders.createdAt));

    const allOrders = dbOrders.map((o) => ({
      id: o.id,
      customerName: o.customerName || 'Покупець',
      customerPhone: o.customerPhone || 'Очікує заповнення',
      item: o.description || 'Товар',
      amount: Math.round(o.amount / 100),
      status: o.status,
      paymentType: (o.paymentType as 'FULL' | 'COD') || 'FULL',
      advanceAmount: o.advanceAmount || 0,
      codAmount: o.codAmount || 0,
      city: o.deliveryCityName || 'Не вказано',
      warehouse: o.deliveryWarehouseNum ? `№${o.deliveryWarehouseNum}` : 'Не вказано',
      ttn: o.ttnNumber || null,
      fiscalReceiptUrl: o.fiscalReceiptUrl || null,
      fiscalReceiptStatus: o.fiscalReceiptStatus || 'NONE',
      autoCreateTtn: (o.metadata as { autoCreateTtn?: boolean } | null)?.autoCreateTtn ?? true,
      date: new Date(o.createdAt).toLocaleString('uk-UA', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }),
    }));

    const filtered =
      !status || status === 'ALL'
        ? allOrders
        : allOrders.filter((o) => o.status === status);

    const totalPaid = allOrders
      .filter((o) => o.status === 'PAID')
      .reduce((sum, o) => {
        if (o.paymentType === 'COD') {
          return sum + Math.round((o.advanceAmount || 0) / 100);
        }
        return sum + o.amount;
      }, 0);

    return {
      data: filtered,
      totalCount: allOrders.length,
      paidCount: allOrders.filter((o) => o.status === 'PAID').length,
      draftCount: allOrders.filter((o) => o.status === 'DRAFT').length,
      totalPaidAmount: totalPaid,
    };
  });

  /**
   * POST /api/orders/:id/simulate-paid
   * Симуляція успішної оплати покупцем (для тестування)
   */
  fastify.post('/:id/simulate-paid', async (request, reply) => {
    const authSeller = extractSellerFromRequest(request);
    if (!authSeller) {
      return reply.unauthorized('Необхідна авторизація через Instagram');
    }

    const { id } = request.params as { id: string };

    const [existingOrder] = await fastify.db
      .select()
      .from(orders)
      .where(and(eq(orders.id, id), eq(orders.sellerId, authSeller.sellerId)))
      .limit(1);

    if (!existingOrder) {
      return reply.notFound('Замовлення не знайдено');
    }

    const metadata = (existingOrder.metadata || {}) as { autoCreateTtn?: boolean };
    const shouldCreateTtn = metadata.autoCreateTtn !== false;

    const generatedTtn = shouldCreateTtn
      ? `2045 ${Math.floor(1000 + Math.random() * 9000)} ${Math.floor(1000 + Math.random() * 9000)} ${Math.floor(10 + Math.random() * 90)}`
      : null;
    const now = new Date();

    const [updatedOrder] = await fastify.db
      .update(orders)
      .set({
        status: 'PAID',
        ttnNumber: generatedTtn,
        updatedAt: now,
      })
      .where(and(eq(orders.id, id), eq(orders.sellerId, authSeller.sellerId)))
      .returning();

    if (!updatedOrder) {
      return reply.notFound('Замовлення не знайдено');
    }

    const sellText = generatedTtn
      ? `🎉 Оплату отримано! Ми створили для вас ТТН Нової Пошти: ${generatedTtn}.`
      : `🎉 Оплату отримано!`;

    if (updatedOrder.conversationId) {
      const sellMsgId = `msg_paid_sell_${id}`;
      const timeStr = now.toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });

      // Перевіряємо, чи повідомлення про оплату не було вже створено раніше
      const [existingPaidMsg] = await fastify.db
        .select()
        .from(messages)
        .where(
          and(
            eq(messages.conversationId, updatedOrder.conversationId),
            eq(messages.senderType, 'SELLER'),
            eq(messages.orderId, id)
          )
        )
        .limit(1);

      if (!existingPaidMsg) {
        await fastify.db.insert(messages).values({
          id: sellMsgId,
          conversationId: updatedOrder.conversationId,
          senderType: 'SELLER',
          text: sellText,
          orderId: id,
          createdAt: now,
        });
      }

      await fastify.db
        .update(conversations)
        .set({
          lastMessageText: sellText,
          lastMessageAt: now,
        })
        .where(eq(conversations.id, updatedOrder.conversationId));

      await broadcastSellerEvent({
        type: 'NEW_MESSAGE',
        sellerId: authSeller.sellerId,
        data: {
          conversationId: updatedOrder.conversationId,
          message: {
            id: sellMsgId,
            sender: 'seller',
            type: 'text',
            orderId: id,
            time: timeStr,
            text: sellText,
          },
        },
      });

      await broadcastSellerEvent({
        type: 'CONVERSATION_UPDATED',
        sellerId: authSeller.sellerId,
        data: {
          conversationId: updatedOrder.conversationId,
          lastMessageText: sellText,
          lastTime: timeStr,
        },
      });
    }

    await broadcastSellerEvent({
      type: 'ORDER_UPDATED',
      sellerId: authSeller.sellerId,
      data: {
        orderId: id,
        status: 'PAID',
        ttn: generatedTtn,
      },
    });

    return {
      id,
      status: 'PAID',
      ttn: generatedTtn,
      message: generatedTtn
        ? 'Замовлення позначено як оплачене, ТТН сформовано'
        : 'Замовлення позначено як оплачене',
    };
  });
};
