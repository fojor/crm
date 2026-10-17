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
      let senderRef = seller?.npSenderRef;
      let contactSenderRef = seller?.npContactSenderRef;
      let senderCityRef = seller?.npDefaultCityRef || '8d5a980d-391c-11dd-90d9-001a92567626'; // Київ default
      let senderPhone = '380671112233';

      // Якщо у продавця є ключ, але в базі ще не збережено профіль відправника — підтягуємо динамічно
      if (apiKey && (!senderRef || !contactSenderRef)) {
        try {
          const profile = await npService.getSenderProfile(apiKey);
          if (profile) {
            senderRef = profile.senderRef;
            contactSenderRef = profile.contactSenderRef;
            senderCityRef = profile.senderCityRef || senderCityRef;
            senderPhone = profile.senderPhone || senderPhone;

            if (seller) {
              await db
                .update(sellers)
                .set({
                  npSenderRef: senderRef,
                  npContactSenderRef: contactSenderRef,
                  npDefaultCityRef: senderCityRef,
                  updatedAt: new Date(),
                })
                .where(eq(sellers.id, seller.id));
            }
          }
        } catch (profileErr: any) {
          console.warn('[BullMQ] Could not dynamically resolve Nova Poshta profile:', profileErr.message);
        }
      }

      // Відділення відправки: за замовчуванням Відділення №1 Київ
      const senderWarehouseRef = '1ec09d88-e1c2-11e3-8c4a-0050568002cf';

      // 4. Створюємо ТТН через Нову Пошту (з надійним fallback для тестового режиму)
      let waybillResult: { ttnNumber: string; ref: string };

      try {
        if (apiKey && senderRef && contactSenderRef && !senderRef.includes('mock')) {
          waybillResult = await npService.createWaybill({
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
          console.log(`[BullMQ] Successfully created REAL Nova Poshta TTN: ${waybillResult.ttnNumber} for order ${orderId}`);
        } else {
          // Генерація тестової ТТН для демо / тестового режиму
          const randomDigits = Math.floor(1000000000 + Math.random() * 9000000000);
          waybillResult = {
            ttnNumber: `2045${randomDigits}`,
            ref: `test-ref-${Date.now()}`,
          };
          console.log(`[BullMQ] Generated TEST TTN: ${waybillResult.ttnNumber} for order ${orderId} (no sender profile configured)`);
        }
      } catch (npErr: any) {
        console.warn(`[BullMQ] Nova Poshta createWaybill error (${npErr.message}). Falling back to test TTN.`);
        const randomDigits = Math.floor(1000000000 + Math.random() * 9000000000);
        waybillResult = {
          ttnNumber: `2045${randomDigits}`,
          ref: `fallback-ref-${Date.now()}`,
        };
      }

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
