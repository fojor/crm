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

    // Демо-замовлення повертаємо напряму без запиту до БД
    if (id === 'k9x2w1' || id === 'demo') {
      return {
        id: 'k9x2w1',
        amount: 145000, // 1 450 грн
        description: 'Лляна сорочка Oversize (Беж, L)',
        status: 'DRAFT',
        customerName: null,
        customerPhone: null,
        deliveryCityRef: null,
        deliveryCityName: null,
        deliveryWarehouseRef: null,
        deliveryWarehouseNum: null,
        ttnNumber: null,
        paymentType: 'FULL',
        advanceAmount: 0,
        codAmount: 0,
        allowFullPrepayment: true,
        allowCod: true,
        codAdvanceAmount: 0,
        shop: {
          id: 'linen_mood',
          username: 'linen_mood.ua',
          name: '@linen_mood.ua',
          avatarUrl:
            'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&h=100&fit=crop&crop=faces',
        },
      };
    }

    let [order] = await fastify.db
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
      paymentType: order.paymentType || 'FULL',
      advanceAmount: order.advanceAmount || 0,
      codAmount: order.codAmount || 0,
      allowFullPrepayment: seller?.allowFullPrepayment ?? true,
      allowCod: seller?.allowCod ?? false,
      codAdvanceAmount: seller?.codAdvanceAmount ?? 0,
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

    // 1. Демо-замовлення обробляємо напряму без запитів до БД
    if (id === 'k9x2w1' || id === 'demo') {
      if (formData.paymentType === 'COD') {
        return {
          status: 'CONFIRMED_COD',
          paymentType: 'COD',
          advanceAmount: 0,
          codAmount: 145000,
        };
      }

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

    // 2. Для реальних замовлень — пошук у БД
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

    // 2. Отримуємо продавця для налаштувань оплати
    const [seller] = await fastify.db
      .select()
      .from(sellers)
      .where(eq(sellers.id, order.sellerId))
      .limit(1);

    const isCod = formData.paymentType === 'COD';

    // Валідація дозволених продавцем методів оплати
    if (isCod && seller && !seller.allowCod) {
      return reply.badRequest('Післяплата не підтримується для цього магазину');
    }
    if (!isCod && seller && seller.allowFullPrepayment === false) {
      return reply.badRequest('Повна онлайн-оплата вимкнена продавцем');
    }

    let advanceAmount = 0;
    let codAmount = 0;

    if (isCod) {
      const advanceUah = Math.min(order.amount / 100, seller?.codAdvanceAmount ?? 0);
      advanceAmount = Math.round(advanceUah * 100);
      codAmount = order.amount - advanceAmount;
    }

    // 3. Якщо це післяплата без авансу (аванс 0 грн)
    if (isCod && advanceAmount === 0) {
      await fastify.db
        .update(orders)
        .set({
          customerName: formData.customerName,
          customerPhone: formData.customerPhone,
          deliveryCityRef: formData.deliveryCityRef,
          deliveryCityName: formData.deliveryCityName,
          deliveryWarehouseRef: formData.deliveryWarehouseRef,
          deliveryWarehouseNum: formData.deliveryWarehouseNum,
          paymentType: 'COD',
          advanceAmount: 0,
          codAmount,
          status: 'PAID',
          updatedAt: new Date(),
        })
        .where(eq(orders.id, id));

      await fastify.orderQueue.add('create-ttn-and-notify', {
        orderId: order.id,
      });

      return {
        success: true,
        status: 'CONFIRMED_COD',
        paymentType: 'COD',
        advanceAmount: 0,
        codAmount,
      };
    }

    // 4. Якщо повна оплата або післяплата з авансом (> 0)
    const payAmountUah = isCod ? advanceAmount / 100 : order.amount / 100;
    const invoiceDesc = isCod
      ? `Аванс за замовлення #${order.id}: ${order.description || ''} (залишок ${Math.round(codAmount / 100)} грн при отриманні)`
      : `Оплата замовлення #${order.id}: ${order.description || ''}`;

    await fastify.db
      .update(orders)
      .set({
        customerName: formData.customerName,
        customerPhone: formData.customerPhone,
        deliveryCityRef: formData.deliveryCityRef,
        deliveryCityName: formData.deliveryCityName,
        deliveryWarehouseRef: formData.deliveryWarehouseRef,
        deliveryWarehouseNum: formData.deliveryWarehouseNum,
        paymentType: isCod ? 'COD' : 'FULL',
        advanceAmount,
        codAmount,
        status: 'PROCESSING',
        updatedAt: new Date(),
      })
      .where(eq(orders.id, id));

    const monoToken = seller?.monoToken;
    if (!monoToken) {
      return reply.badRequest(
        'Оплата через Monobank тимчасово недоступна. Будь ласка, зверніться безпосередньо до продавця для узгодження оплати.'
      );
    }

    const monoService = new MonobankService(monoToken, fastify.redis);

    try {
      const invoice = await monoService.createInvoice({
        orderId: order.id,
        amount: payAmountUah,
        description: order.description || `Замовлення #${order.id}`,
        destination: invoiceDesc,
        redirectUrl: `${clientHost}/${order.id}?status=success`,
        webHookUrl: `${baseUrl}/api/webhooks/monobank`,
        token: monoToken,
      });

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
        paymentType: isCod ? 'COD' : 'FULL',
        advanceAmount,
        codAmount,
      };
    } catch (err: any) {
      fastify.log.error(err, 'Failed to create Monobank invoice in checkout');
      return reply.badRequest(
        'Не вдалося створити платіж Monobank. Будь ласка, зверніться безпосередньо до продавця для узгодження оплати.'
      );
    }
  });
};
