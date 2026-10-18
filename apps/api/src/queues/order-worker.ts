import { Worker, Job } from 'bullmq';
import { eq, and, DbClient, orders, sellers, messages, conversations } from '@crm/db';
import { NovaPoshtaService } from '../services/nova-poshta';
import { MetaService } from '../services/meta';
import { broadcastSellerEvent } from '../services/events';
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

      // 3. Отримуємо дані продавця (ключі Нової Пошти)
      const [seller] = await db
        .select()
        .from(sellers)
        .where(eq(sellers.id, order.sellerId))
        .limit(1);

      const orderMetadata = (order.metadata as Record<string, unknown>) || {};
      const shouldAutoCreateTtn = orderMetadata.autoCreateTtn !== false;
      const sellerApiKey = seller?.npApiKey?.trim() || '';

      // Перевіряємо наявність даних для доставки (лише якщо увімкнено створення ТТН)
      if (shouldAutoCreateTtn && (!order.deliveryCityRef || !order.deliveryWarehouseRef)) {
        console.warn(`[BullMQ] Order ${orderId} missing delivery details. Waiting for customer input.`);
        return { status: 'waiting_delivery_details' };
      }

      let createdTtnNumber: string | null = null;

      // Створюємо ТТН ТІЛЬКИ якщо продавець налаштував свій API-ключ і увімкнув автостворення
      if (shouldAutoCreateTtn && sellerApiKey) {
        let senderRef = seller?.npSenderRef;
        let contactSenderRef = seller?.npContactSenderRef;
        let senderCityRef = seller?.npDefaultCityRef || '8d5a980d-391c-11dd-90d9-001a92567626'; // Київ default
        let senderPhone = '380671112233';

        // Автоматично підтягуємо профіль відправника, якщо ще не збережено
        if (!senderRef || !contactSenderRef) {
          try {
            const profile = await npService.getSenderProfile(sellerApiKey);
            if (profile) {
              senderRef = profile.senderRef;
              contactSenderRef = profile.contactSenderRef;
              senderCityRef = seller?.npDefaultCityRef || profile.senderCityRef || senderCityRef;
              senderPhone = profile.senderPhone || senderPhone;

              if (seller) {
                await db
                  .update(sellers)
                  .set({
                    npSenderRef: senderRef,
                    npContactSenderRef: contactSenderRef,
                    npDefaultCityRef: senderCityRef,
                    senderCity: seller.senderCity || profile.senderCityName || null,
                    senderWarehouseRef: seller.senderWarehouseRef || profile.senderWarehouseRef || null,
                    senderWarehouse: seller.senderWarehouse || profile.senderWarehouseName || null,
                    updatedAt: new Date(),
                  })
                  .where(eq(sellers.id, seller.id));
              }
            }
          } catch (profileErr: any) {
            console.warn('[BullMQ] Could not resolve Nova Poshta profile:', profileErr.message);
          }
        }

        const senderWarehouseRef =
          seller?.senderWarehouseRef || '1ec09d88-e1c2-11e3-8c4a-0050568002cf';

        if (senderRef && contactSenderRef && order.deliveryCityRef && order.deliveryWarehouseRef) {
          try {
            const waybillResult = await npService.createWaybill({
              apiKey: sellerApiKey,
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

            createdTtnNumber = waybillResult.ttnNumber;
            console.log(`[BullMQ] Successfully created REAL Nova Poshta TTN: ${createdTtnNumber} for order ${orderId}`);
          } catch (npErr: any) {
            console.error(`[BullMQ] Nova Poshta createWaybill error (${npErr.message}). TTN not created.`);
          }
        }
      } else {
        console.log(`[BullMQ] TTN creation skipped for order ${orderId} (autoCreateTtn: ${shouldAutoCreateTtn}, hasApiKey: ${Boolean(sellerApiKey)})`);
      }

      // 4. Якщо створено ТТН, оновлюємо в базі замовлення
      if (createdTtnNumber) {
        await db
          .update(orders)
          .set({
            ttnNumber: createdTtnNumber,
            updatedAt: new Date(),
          })
          .where(eq(orders.id, orderId));
      }

      // 5. Формуємо повідомлення для Instagram Direct
      let directNotification: string;
      if (createdTtnNumber) {
        directNotification = `🎉 Оплату отримано! Ми створили для вас ТТН Нової Пошти: ${createdTtnNumber}.`;
      } else {
        directNotification = `🎉 Оплату отримано!`;
      }

      // 6. Відправка повідомлення в Instagram Direct через Meta Send API
      const token = seller?.igAccessToken || 'mock-token';
      let sendResult: { messageId?: string } | null = null;
      try {
        sendResult = await metaService.sendDirectMessage(
          token,
          order.igRecipientId,
          directNotification
        );
        console.log(
          `[BullMQ] Sent Direct message to ${order.igRecipientId} (messageId: ${sendResult?.messageId})`
        );
      } catch (sendErr: any) {
        console.error(
          `[BullMQ] Failed to send Direct message to ${order.igRecipientId}:`,
          sendErr.message
        );
      }

      let convId = order.conversationId;
      if (!convId) {
        const [foundConv] = await db
          .select()
          .from(conversations)
          .where(
            and(
              eq(conversations.sellerId, order.sellerId),
              eq(conversations.customerIgId, order.igRecipientId)
            )
          )
          .limit(1);
        if (foundConv) {
          convId = foundConv.id;
        }
      }

      const validMessageId = sendResult?.messageId || `msg_paid_sell_${order.id}`;
      const now = new Date();
      const timeStr = now.toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });

      if (convId) {
        const [existingMsg] = await db
          .select()
          .from(messages)
          .where(eq(messages.id, validMessageId))
          .limit(1);

        if (!existingMsg) {
          await db.insert(messages).values({
            id: validMessageId,
            conversationId: convId,
            senderType: 'SELLER',
            text: directNotification,
            orderId: order.id,
            createdAt: now,
          });
        }

        await db
          .update(conversations)
          .set({
            lastMessageText: directNotification,
            lastMessageAt: now,
          })
          .where(eq(conversations.id, convId));

        await broadcastSellerEvent({
          type: 'NEW_MESSAGE',
          sellerId: order.sellerId,
          data: {
            conversationId: convId,
            message: {
              id: validMessageId,
              sender: 'seller',
              text: directNotification,
              time: timeStr,
              type: 'text',
              orderId: order.id,
            },
          },
        });

        await broadcastSellerEvent({
          type: 'CONVERSATION_UPDATED',
          sellerId: order.sellerId,
          data: {
            conversationId: convId,
            lastMessageText: directNotification,
            lastTime: timeStr,
          },
        });
      }

      await broadcastSellerEvent({
        type: 'ORDER_UPDATED',
        sellerId: order.sellerId,
        data: {
          orderId: order.id,
          status: 'PAID',
          ttn: createdTtnNumber,
        },
      });

      return {
        ttnNumber: createdTtnNumber,
        status: createdTtnNumber ? 'ttn_created' : 'payment_confirmed_no_ttn',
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
