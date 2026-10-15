import { FastifyPluginAsync } from 'fastify';
import { eq, desc, orders, messages, conversations, sellers } from '@crm/db';

const DEFAULT_MOCK_ORDERS = [
  {
    id: 'k9x2w1',
    customerName: 'Олена Коваль',
    customerPhone: '+380 97 123 45 67',
    item: 'Лляна сорочка Oversize (Беж, L)',
    amount: 1450,
    status: 'PAID' as const,
    city: 'Київ',
    warehouse: 'Відділення №42 (вул. Саксаганського, 119)',
    ttn: '2045 0912 3456 78',
    date: 'Сьогодні, 14:26',
  },
  {
    id: 'm8v3b2',
    customerName: 'Ярослав Мельник',
    customerPhone: '+380 50 882 11 02',
    item: 'Штани льон Casual (Хакі, 32)',
    amount: 1800,
    status: 'PAID' as const,
    city: 'Львів',
    warehouse: 'Відділення №8',
    ttn: '2045 0819 9921 44',
    date: 'Сьогодні, 13:08',
  },
  {
    id: 'q1w2e3',
    customerName: 'Ірина Данилко',
    customerPhone: '+380 67 334 55 99',
    item: 'Сукня міді льон (Молочна, S)',
    amount: 2200,
    status: 'PAID' as const,
    city: 'Дніпро',
    warehouse: 'Поштомат №4401',
    ttn: '2045 0711 2341 55',
    date: 'Сьогодні, 11:45',
  },
  {
    id: 'r4t5y6',
    customerName: 'Марта Василенко',
    customerPhone: '+380 93 451 90 22',
    item: 'Лляний топ (Білий, M)',
    amount: 750,
    status: 'DRAFT' as const,
    city: 'Одеса',
    warehouse: 'Відділення №15',
    ttn: null,
    date: 'Вчора, 18:20',
  },
  {
    id: 'z9x8c7',
    customerName: 'Сергій Воробей',
    customerPhone: '+380 68 111 22 33',
    item: 'Шорти літні (Пісочні, L)',
    amount: 600,
    status: 'DRAFT' as const,
    city: 'Харків',
    warehouse: 'Поштомат №3105',
    ttn: null,
    date: 'Вчора, 16:10',
  },
];

export const orderRoutes: FastifyPluginAsync = async (fastify) => {
  /**
   * GET /api/orders
   * Отримання реєстру замовлень продавця з можливістю фільтрації за статусом
   */
  fastify.get('/', async (request) => {
    const { status } = request.query as { status?: string };

    const dbOrders = await fastify.db
      .select()
      .from(orders)
      .orderBy(desc(orders.createdAt));

    let allOrders = dbOrders.map((o) => ({
      id: o.id,
      customerName: o.customerName || 'Покупець',
      customerPhone: o.customerPhone || 'Номер приховано',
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

    // Якщо в базі менше замовлень, ніж у демо, об’єднуємо з дефолтними моками
    if (allOrders.length === 0) {
      allOrders = DEFAULT_MOCK_ORDERS;
    }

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
   * Симуляція успішної оплати покупцем (для локального тестування/демо)
   */
  fastify.post('/:id/simulate-paid', async (request, reply) => {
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
      .where(eq(orders.id, id))
      .returning();

    if (updatedOrder && updatedOrder.conversationId) {
      // Додаємо підтвердження оплати та створення ТТН у чат
      await fastify.db.insert(messages).values([
        {
          id: `msg_paid_cust_${Date.now()}`,
          conversationId: updatedOrder.conversationId,
          senderType: 'CUSTOMER',
          text: 'Оплату успішно здійснено через Apple Pay! Дякую.',
          createdAt: now,
        },
        {
          id: `msg_paid_sell_${Date.now() + 1}`,
          conversationId: updatedOrder.conversationId,
          senderType: 'SELLER',
          text: `🎉 Оплату ${Math.round(updatedOrder.amount / 100)} грн отримано! Ми створили для вас ТТН Нової Пошти: ${generatedTtn}. Відправка сьогодні.`,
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
    }

    return {
      id,
      status: 'PAID',
      ttn: generatedTtn,
      message: 'Замовлення позначено як оплачене, ТТН сформовано',
    };
  });
};
