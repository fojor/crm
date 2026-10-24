import { Worker, Job } from 'bullmq';
import { eq, and, desc, DbClient, sellers, conversations, messages } from '@crm/db';
import { MetaWebhookPayload } from '../services/meta';
import { broadcastSellerEvent } from '../services/events';
import { env } from '../config/env';

export function createMetaWorker(db: DbClient): Worker<MetaWebhookPayload> {
  const worker = new Worker<MetaWebhookPayload>(
    'meta-incoming',
    async (job: Job<MetaWebhookPayload>) => {
      const payload = job.data;
      console.log(`[BullMQ:meta-worker] Processing Meta webhook event (job #${job.id})`);

      if (!payload.entry || !Array.isArray(payload.entry)) {
        console.warn('[BullMQ:meta-worker] No entries in Meta webhook payload');
        return { processed: 0 };
      }

      let processedCount = 0;

      for (const entry of payload.entry) {
        const messagingList = [...(entry.messaging || [])];
        if (Array.isArray((entry as any).changes)) {
          for (const change of (entry as any).changes) {
            if (change?.field === 'messages' && change?.value) {
              messagingList.push(change.value);
            }
          }
        }

        for (const item of messagingList) {
          // Обробка реакцій на повідомлення
          if (item.reaction) {
            const reactionMid = item.reaction.mid;
            const action = item.reaction.action;
            const emoji = action === 'unreact' ? null : (item.reaction.emoji || item.reaction.reaction || '❤️');
            const senderId = item.sender?.id;
            const recipientId = item.recipient?.id || entry.id;

            let [seller] = await db
              .select()
              .from(sellers)
              .where(eq(sellers.igUserId, recipientId))
              .limit(1);

            if (!seller && senderId) {
              const [sellerBySender] = await db
                .select()
                .from(sellers)
                .where(eq(sellers.igUserId, senderId))
                .limit(1);
              seller = sellerBySender;
            }

            if (!seller) {
              const fallback = await db.select().from(sellers).limit(1);
              seller = fallback[0];
            }

            if (seller && reactionMid) {
              await db
                .update(messages)
                .set({ reaction: emoji })
                .where(eq(messages.id, reactionMid));

              await broadcastSellerEvent({
                type: 'MESSAGE_REACTION_UPDATED',
                sellerId: seller.id,
                data: {
                  messageId: reactionMid,
                  reaction: emoji,
                },
              });
              console.log(`[BullMQ:meta-worker] Updated reaction for message ${reactionMid}: ${emoji}`);
              processedCount++;
            }
            continue;
          }

          if (!item.message) {
            // Пропускаємо звіти про доставку або прочитання
            continue;
          }

          const isEcho = Boolean(item.message.is_echo);
          const senderId = item.sender?.id || 'unknown_sender';
          const recipientId = item.recipient?.id || entry.id || 'unknown_recipient';
          const mid = item.message.mid || `mid_${Date.now()}`;
          const text = item.message.text || '';
          const rawTs = Number(item.timestamp);
          const messageTime = !isNaN(rawTs) && rawTs > 0
            ? new Date(rawTs < 10_000_000_000 ? rawTs * 1000 : rawTs)
            : new Date();

          const sellerIgId = isEcho ? senderId : (recipientId || entry.id);
          const customerIgId = isEcho ? recipientId : senderId;

          // 1. Пошук продавця за Instagram Scoped ID
          let [seller] = await db
            .select()
            .from(sellers)
            .where(eq(sellers.igUserId, sellerIgId))
            .limit(1);

          if (!seller) {
            // Якщо продавець ще не прив'язав точний ID, використовуємо першого продавця як фолбек
            const fallbackSellers = await db.select().from(sellers).limit(1);
            const candidate = fallbackSellers[0];
            if (!candidate) {
              const [newSeller] = await db
                .insert(sellers)
                .values({
                  id: 'seller_default_1',
                  email: 'shop@indirect.biz',
                  igUserId: sellerIgId,
                  igUsername: 'indirect.demo.shop',
                })
                .returning();
              seller = newSeller;
              console.log(`[BullMQ:meta-worker] Auto-created default seller for IG ID ${sellerIgId}`);
            } else if (!candidate.igUserId || candidate.igUserId === sellerIgId) {
              seller = candidate;
              if (!seller.igUserId) {
                await db
                  .update(sellers)
                  .set({ igUserId: sellerIgId })
                  .where(eq(sellers.id, seller.id));
                seller.igUserId = sellerIgId;
              }
            } else {
              console.log(
                `[BullMQ:meta-worker] Ignoring event for IG ID ${sellerIgId} (active store IG ID is ${candidate.igUserId})`
              );
              continue;
            }
          }

          // Спроба отримати реальний нікнейм та аватарку покупця через Graph API
          let resolvedUsername: string | undefined;
          let resolvedAvatar: string | undefined;

          if (seller.igAccessToken && !seller.igAccessToken.startsWith('mock-')) {
            try {
              const baseHost = seller.igAccessToken.startsWith('IG')
                ? 'https://graph.instagram.com'
                : 'https://graph.facebook.com';
              const profileRes = await fetch(
                `${baseHost}/v21.0/${customerIgId}?fields=username,name,profile_pic&access_token=${seller.igAccessToken}`
              );
              if (profileRes.ok) {
                const profile = (await profileRes.json()) as {
                  username?: string;
                  name?: string;
                  profile_pic?: string;
                };
                if (profile.username) resolvedUsername = profile.username;
                if (profile.profile_pic) resolvedAvatar = profile.profile_pic;
              }
            } catch {
              // ignore profile fetch errors
            }
          }

          // 2. Пошук або створення діалогу (Conversation)
          const conversationId = `conv_${seller.id}_${customerIgId}`;
          const [existingConv] = await db
            .select()
            .from(conversations)
            .where(eq(conversations.id, conversationId))
            .limit(1);

          const newUnreadCount = isEcho
            ? (existingConv?.unreadCount || 0)
            : ((existingConv?.unreadCount || 0) + 1);

          if (!existingConv) {
            await db.insert(conversations).values({
              id: conversationId,
              sellerId: seller.id,
              customerIgId,
              customerUsername: resolvedUsername || `user_${customerIgId.slice(-4)}`,
              customerAvatar: resolvedAvatar,
              lastMessageText: text,
              lastMessageAt: messageTime,
              isWithin24hWindow: true,
              isAutopilotEnabled: false,
              unreadCount: newUnreadCount,
            });
            console.log(`[BullMQ:meta-worker] Created new conversation ${conversationId}`);
          } else {
            await db
              .update(conversations)
              .set({
                ...(resolvedUsername ? { customerUsername: resolvedUsername } : {}),
                ...(resolvedAvatar ? { customerAvatar: resolvedAvatar } : {}),
                lastMessageText: text,
                lastMessageAt: messageTime,
                isWithin24hWindow: true,
                unreadCount: newUnreadCount,
              })
              .where(eq(conversations.id, conversationId));
          }

          // 3. Збереження повідомлення з дедуплікацією за MID
          const [existingMsg] = await db
            .select()
            .from(messages)
            .where(eq(messages.id, mid))
            .limit(1);

          if (existingMsg) {
            console.log(`[BullMQ:meta-worker] Message ${mid} already exists, skipping duplicate`);
            continue;
          }

          // Якщо це echo повідомлення (відправлене від імені продавця/сторінки),
          // перевіряємо, чи ми вже зберегли його з кабінету за останні 60 секунд
          if (isEcho) {
            const urlMatch = text.match(/pay\.(?:indirect|mbnk)\.biz\/([a-zA-Z0-9_\-]+)/i);
            const orderSlugFromEcho = urlMatch ? urlMatch[1] : null;

            const recentSellerMsgs = await db
              .select()
              .from(messages)
              .where(
                and(
                  eq(messages.conversationId, conversationId),
                  eq(messages.senderType, 'SELLER')
                )
              )
              .orderBy(desc(messages.createdAt))
              .limit(5);

            const recentSellerMsg = recentSellerMsgs.find((m) => {
              if (m.text === text) return true;
              if (orderSlugFromEcho && (m.orderId === orderSlugFromEcho || (m.text && m.text.includes(orderSlugFromEcho)))) return true;
              return false;
            });

            const isRecentMatch =
              recentSellerMsg &&
              Date.now() - new Date(recentSellerMsg.createdAt).getTime() < 120_000;

            if (isRecentMatch) {
              console.log(
                `[BullMQ:meta-worker] Echo matched recent CRM seller message ${recentSellerMsg.id}, syncing to MID ${mid}`
              );
              if (recentSellerMsg.id !== mid || recentSellerMsg.text !== text) {
                await db
                  .update(messages)
                  .set({ id: mid, text })
                  .where(eq(messages.id, recentSellerMsg.id));
              }
              // Повідомлення вже є в чаті продавця, не створюємо дубль і не бродкастимо повторно
              continue;
            }
          }

          const timeStr = messageTime.toLocaleTimeString('uk-UA', {
            hour: '2-digit',
            minute: '2-digit',
          });

          await db.insert(messages).values({
            id: mid,
            conversationId,
            senderType: isEcho ? 'SELLER' : 'CUSTOMER',
            text,
            createdAt: messageTime,
          });
          console.log(`[BullMQ:meta-worker] Saved message ${mid} in conversation ${conversationId}`);
          processedCount++;

          // Надсилаємо оновлення через WebSocket у дашборд продавця
          await broadcastSellerEvent({
            type: 'NEW_MESSAGE',
            sellerId: seller.id,
            data: {
              conversationId,
              message: {
                id: mid,
                sender: isEcho ? 'seller' : 'customer',
                text,
                time: timeStr,
                type: 'text',
              },
            },
          });

          await broadcastSellerEvent({
            type: 'CONVERSATION_UPDATED',
            sellerId: seller.id,
            data: {
              conversationId,
              lastMessageText: text,
              lastTime: timeStr,
              unread: newUnreadCount,
              username: resolvedUsername || existingConv?.customerUsername,
              avatar: resolvedAvatar || existingConv?.customerAvatar,
            },
          });
        }
      }

      return { processed: processedCount };
    },
    {
      connection: { url: env.REDIS_URL },
      concurrency: 5,
    }
  );

  worker.on('failed', (job, err) => {
    console.error(`[BullMQ:meta-worker] Job ${job?.id} failed with error:`, err.message);
  });

  worker.on('error', (err) => {
    if (err?.message?.includes('Connection is closed')) return;
    console.warn('[BullMQ:meta-worker] Worker Redis error:', err.message);
  });

  return worker;
}
