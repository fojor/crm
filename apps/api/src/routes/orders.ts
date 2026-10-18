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
      city: o.deliveryCityName || 'Не вказано',
      warehouse: o.deliveryWarehouseNum ? `№${o.deliveryWarehouseNum}` : 'Не вказано',
      ttn: o.ttnNumber || null,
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
      .reduce((sum, o) => sum + o.amount, 0);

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

    const generatedTtn = `2045 ${Math.floor(1000 + Math.random() * 9000)} ${Math.floor(1000 + Math.random() * 9000)} ${Math.floor(10 + Math.random() * 90)}`;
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

    if (updatedOrder.conversationId) {
      const custMsgId = `msg_paid_cust_${Date.now()}`;
      const sellMsgId = `msg_paid_sell_${Date.now() + 1}`;
      const custText = 'Оплату успішно здійснено через Apple Pay! Дякую.';
      const sellText = `🎉 Оплату ${Math.round(updatedOrder.amount / 100)} грн отримано! Ми створили для вас ТТН Нової Пошти: ${generatedTtn}. Відправка сьогодні.`;
      const timeStr = new Date(now.getTime() + 1000).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });

      await fastify.db.insert(messages).values([
        {
          id: custMsgId,
          conversationId: updatedOrder.conversationId,
          senderType: 'CUSTOMER',
          text: custText,
          createdAt: now,
        },
        {
          id: sellMsgId,
          conversationId: updatedOrder.conversationId,
          senderType: 'SELLER',
          text: sellText,
          createdAt: new Date(now.getTime() + 1000),
        },
      ]);

      await fastify.db
        .update(conversations)
        .set({
          lastMessageText: `🎉 Оплату ${Math.round(updatedOrder.amount / 100)} грн отримано! ТТН: ${generatedTtn}`,
          lastMessageAt: new Date(now.getTime() + 1000),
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
          lastMessageText: `🎉 Оплату ${Math.round(updatedOrder.amount / 100)} грн отримано! ТТН: ${generatedTtn}`,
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
      message: 'Замовлення позначено як оплачене, ТТН сформовано',
    };
  });
};
