import { Worker, Job } from 'bullmq';
import { eq, DbClient, orders, sellers, messages } from '@crm/db';
import { NovaPoshtaService } from '../services/nova-poshta';
import { MetaService } from '../services/meta';
import { CreateTtnJobData } from './order-queue';
import { env } from '../config/env';

export function createOrderWorker(
  db: DbClient,
  npService: NovaPoshtaService,
  metaService: MetaService
): Worker<CreateTtnJobData> {
  const worker = new Worker<CreateTtnJobData>(
    'order-processing',
    async (job: Job<CreateTtnJobData>) => {
      const { orderId } = job.data;
      console.log(`[BullMQ] Processing job create-ttn-and-notify for order ${orderId} (attempt #${job.attemptsMade + 1})`);

      // 1. Отримуємо замовлення з бази даних
      const [order] = await db
        .select()
        .from(orders)
        .where(eq(orders.id, orderId))
        .limit(1);

      if (!order) {
        throw new Error(`Order ${orderId} not found in database`);
      }

      // 2. Ідемпотентність: якщо ТТН уже створена, завершуємо без повторної генерації
      if (order.ttnNumber) {
        console.log(`[BullMQ] Order ${orderId} already has TTN: ${order.ttnNumber}. Skipping generation.`);
        return { ttnNumber: order.ttnNumber, status: 'already_generated' };
      }

      // Перевіряємо наявність даних для доставки
      if (!order.deliveryCityRef || !order.deliveryWarehouseRef) {
        console.warn(`[BullMQ] Order ${orderId} missing delivery details. Waiting for customer input.`);
        return { status: 'waiting_delivery_details' };
      }

      // 3. Отримуємо дані продавця (ключі Нової Пошти)
      const [seller] = await db
        .select()
        .from(sellers)
        .where(eq(sellers.id, order.sellerId))
        .limit(1);

      const apiKey = seller?.npApiKey || env.NOVA_POSHTA_API_KEY || '';
      const senderRef = seller?.npSenderRef || 'mock-sender-ref';
      const contactSenderRef = seller?.npContactSenderRef || 'mock-contact-sender-ref';
      const senderCityRef = seller?.npDefaultCityRef || '8d5a980d-391c-11dd-90d9-001a92567626'; // Київ default
      const senderWarehouseRef = 'wh-1-kyiv';
      const senderPhone = '380671112233';

      // 4. Створюємо ТТН через Нову Пошту
      const waybillResult = await npService.createWaybill({
        apiKey,
        senderRef,
        contactSenderRef,
        senderPhone,
        senderCityRef,
        senderWarehouseRef,
        recipientCityRef: order.deliveryCityRef,
        recipientWarehouseRef: order.deliveryWarehouseRef,
        recipientName: order.customerName || 'Покупець',
        recipientPhone: order.customerPhone || '380970000000',
        cost: Math.round(order.amount / 100),
        description: order.description || 'Одяг та аксесуари',
      });

      console.log(`[BullMQ] Successfully created TTN: ${waybillResult.ttnNumber} for order ${orderId}`);

      // 5. Зберігаємо ТТН у замовлення
      await db
        .update(orders)
        .set({
          ttnNumber: waybillResult.ttnNumber,
          updatedAt: new Date(),
        })
        .where(eq(orders.id, orderId));

      // 6. Формуємо повідомлення для Instagram Direct
      const directNotification =
        `Дякуємо! Оплату ${order.amount / 100} грн отримано.\n` +
        `Ми вже готуємо відправку. Ваша ТТН Нової Пошти: ${waybillResult.ttnNumber}\n` +
        `Відстежити доставку можна у додатку Нової Пошти.`;

      // 7. Відправка повідомлення в Instagram Direct через Meta Send API
      const token = seller?.igAccessToken || 'mock-token';
      try {
        const sendResult = await metaService.sendDirectMessage(
          token,
          order.igRecipientId,
          directNotification
        );
        console.log(
          `[BullMQ] Sent Direct message to ${order.igRecipientId} with TTN (messageId: ${sendResult.messageId})`
        );

        // Якщо замовлення прив'язане до діалогу, зберігаємо системне повідомлення в історію
        if (order.conversationId) {
          await db.insert(messages).values({
            id: sendResult.messageId,
            conversationId: order.conversationId,
            senderType: 'SYSTEM',
            text: directNotification,
            orderId: order.id,
            createdAt: new Date(),
          });
        }
      } catch (sendErr: any) {
        console.error(
          `[BullMQ] Failed to send Direct message to ${order.igRecipientId}:`,
          sendErr.message
        );
      }

      return {
        ttnNumber: waybillResult.ttnNumber,
        status: 'success',
      };
    },
    {
      connection: { url: env.REDIS_URL },
      concurrency: 5,
    }
  );

  worker.on('failed', (job, err) => {
    console.error(`[BullMQ] Job ${job?.id} failed with error:`, err.message);
  });

  return worker;
}
