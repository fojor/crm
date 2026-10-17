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

    let [order] = await fastify.db
      .select()
      .from(orders)
      .where(eq(orders.id, id))
      .limit(1);

    if (!order && (id === 'k9x2w1' || id === 'demo')) {
      return {
        id: 'k9x2w1',
        amount: 145000, // 1 450 грн
        description: 'Лляна сорочка Oversize (Беж, L)',
        status: 'DRAFT',
        customerName: 'Коваль Олена',
        customerPhone: '+380971234567',
        deliveryCityRef: '8d5a980d-391c-11dd-90d9-001a92567626',
        deliveryCityName: 'Київ',
        deliveryWarehouseRef: 'wh-1-kyiv',
        deliveryWarehouseNum: '1',
        ttnNumber: null,
        shop: {
          id: 'linen_mood',
          username: 'linen_mood.ua',
          name: '@linen_mood.ua',
          avatarUrl:
            'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&h=100&fit=crop&crop=faces',
        },
      };
    }

    if (!order) {
      return reply.notFound('Замовлення не знайдено або термін дії посилання закінчився');
    }

    const [seller] = await fastify.db
      .select()
      .from(sellers)
      .where(eq(sellers.id, order.sellerId))
      .limit(1);

    const shopUsername = seller?.igUsername || 'direct_shop';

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
      ttnNumber: order.ttnNumber,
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

    // Визначаємо хост клієнта для редіректу Monobank після оплати:
    const protocol = request.headers['x-forwarded-proto'] || 'http';
    const host = request.headers.host || `localhost:${env.PORT}`;
    const baseUrl = `${protocol}://${host}`;
    const isProd = env.NODE_ENV === 'production' || host.includes('indirect.biz');
    let clientHost = request.headers.origin;
    if (!clientHost || (isProd && clientHost.includes('localhost'))) {
      clientHost = isProd ? 'https://pay.indirect.biz' : 'http://localhost:5173';
    }

    // 1. Пошук замовлення
    const [order] = await fastify.db
      .select()
      .from(orders)
      .where(eq(orders.id, id))
      .limit(1);

    // Створення реального інвойсу Monobank для демо-замовлення, якщо його немає в БД
    if (!order && (id === 'k9x2w1' || id === 'demo')) {
      const monoToken = env.MONO_TOKEN;
      const monoService = new MonobankService(monoToken, fastify.redis);
      try {
        const invoice = await monoService.createInvoice({
          orderId: id,
          amount: 1450, // 1 450 грн
          description: 'Лляна сорочка Oversize (Беж, L)',
          destination: `Оплата замовлення #${id}: Лляна сорочка Oversize (Беж, L)`,
          redirectUrl: `${clientHost}/${id}?status=success`,
          webHookUrl: `${baseUrl}/api/webhooks/monobank`,
          token: monoToken,
        });

        return {
          paymentUrl: invoice.pageUrl,
          invoiceId: invoice.invoiceId,
          status: 'PROCESSING',
        };
      } catch (err: any) {
        fastify.log.error(err, 'Failed to create Monobank demo invoice');
        return {
          paymentUrl: `${clientHost}/${id}?status=success`,
          invoiceId: `demo-inv-${Date.now()}`,
          status: 'PROCESSING',
        };
      }
    }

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
