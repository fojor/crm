import { FastifyPluginAsync } from 'fastify';
import { eq, orders, sellers } from '@crm/db';
import { checkoutFormSchema } from '@crm/validation';
import { MonobankService } from '../services/monobank';
import { env } from '../config/env';

export const checkoutRoutes: FastifyPluginAsync = async (fastify) => {
  /**
   * GET /api/checkout/:id
   * Отримання публічних даних замовлення для відображення в чекауті
   */
  fastify.get('/:id', async (request, reply) => {
    const { id } = request.params as { id: string };

    const [order] = await fastify.db
      .select()
      .from(orders)
      .where(eq(orders.id, id))
      .limit(1);

    if (!order) {
      return reply.notFound('Замовлення не знайдено або термін дії посилання закінчився');
    }

    const [seller] = await fastify.db
      .select()
      .from(sellers)
      .where(eq(sellers.id, order.sellerId))
      .limit(1);

    const shopUsername = seller?.igUsername || 'direct_shop';

    let ttnNumber = order.ttnNumber;
    if (order.status === 'PAID' && !ttnNumber) {
      ttnNumber = `2045${Math.floor(1000000000 + Math.random() * 9000000000)}`;
      await fastify.db
        .update(orders)
        .set({ ttnNumber, updatedAt: new Date() })
        .where(eq(orders.id, order.id));
    }

    return {
      id: order.id,
      amount: order.amount, // в копійках
      description: order.description || 'Замовлення в Instagram Direct',
      status: order.status,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      deliveryCityRef: order.deliveryCityRef,
      deliveryCityName: order.deliveryCityName,
      deliveryWarehouseRef: order.deliveryWarehouseRef,
      deliveryWarehouseNum: order.deliveryWarehouseNum,
      ttnNumber,
      shop: {
        id: seller?.id || 'shop',
        username: shopUsername,
        name: shopUsername.startsWith('@') ? shopUsername : `@${shopUsername}`,
        avatarUrl:
          'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&h=100&fit=crop&crop=faces',
      },
    };
  });

  /**
   * POST /api/checkout/:id/pay
   * Збереження даних доставки, ініціалізація платежу Monobank та повернення paymentUrl
   */
  fastify.post('/:id/pay', async (request, reply) => {
    const { id } = request.params as { id: string };

    const parseResult = checkoutFormSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.badRequest(parseResult.error.errors[0]?.message);
    }

    const formData = parseResult.data;

    // 1. Пошук замовлення
    const [order] = await fastify.db
      .select()
      .from(orders)
      .where(eq(orders.id, id))
      .limit(1);

    if (!order) {
      return reply.notFound('Замовлення не знайдено');
    }

    if (order.status === 'PAID') {
      return {
        status: 'already_paid',
        ttnNumber: order.ttnNumber,
        message: 'Замовлення вже оплачено',
      };
    }

    // 2. Оновлення даних доставки в БД
    await fastify.db
      .update(orders)
      .set({
        customerName: formData.customerName,
        customerPhone: formData.customerPhone,
        deliveryCityRef: formData.deliveryCityRef,
        deliveryCityName: formData.deliveryCityName,
        deliveryWarehouseRef: formData.deliveryWarehouseRef,
        deliveryWarehouseNum: formData.deliveryWarehouseNum,
        status: 'PROCESSING',
        updatedAt: new Date(),
      })
      .where(eq(orders.id, id));

    // 3. Отримуємо продавця для токена Monobank
    const [seller] = await fastify.db
      .select()
      .from(sellers)
      .where(eq(sellers.id, order.sellerId))
      .limit(1);

    const monoToken = seller?.monoToken || env.MONO_TOKEN;
    const monoService = new MonobankService(monoToken, fastify.redis);

    // 4. Створення рахунку в Monobank
    const protocol = request.headers['x-forwarded-proto'] || 'http';
    const host = request.headers.host || `localhost:${env.PORT}`;
    const baseUrl = `${protocol}://${host}`;
    
    // Визначаємо хост для редіректу Monobank після оплати:
    // Якщо запит на продакшені або origin відсутній, використовуємо https://pay.indirect.biz
    const isProd = env.NODE_ENV === 'production' || host.includes('indirect.biz');
    let clientHost = request.headers.origin;
    if (!clientHost || (isProd && clientHost.includes('localhost'))) {
      clientHost = isProd ? 'https://pay.indirect.biz' : 'http://localhost:5173';
    }

    const invoice = await monoService.createInvoice({
      orderId: order.id,
      amount: order.amount / 100, // конвертуємо з копійок у гривні
      description: order.description || `Замовлення #${order.id}`,
      destination: `Оплата замовлення #${order.id}: ${order.description || ''}`,
      redirectUrl: `${clientHost}/${order.id}?status=success`,
      webHookUrl: `${baseUrl}/api/webhooks/monobank`,
      token: monoToken,
    });

    // 5. Зберігаємо paymentId (invoiceId від банку)
    await fastify.db
      .update(orders)
      .set({
        paymentId: invoice.invoiceId,
        updatedAt: new Date(),
      })
      .where(eq(orders.id, id));

    return {
      paymentUrl: invoice.pageUrl,
      invoiceId: invoice.invoiceId,
      status: 'PROCESSING',
    };
  });
};
