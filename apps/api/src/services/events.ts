import Redis from 'ioredis';
import { Conversation, Message } from '@crm/db';
import { env } from '../config/env';
import { ChatSender, PauseReason, toChatSender, toPauseReason } from './autopilot';

export interface ClientSocket {
  send(data: string): void;
  readyState: number;
  on(event: string, listener: (...args: any[]) => void): void;
}

export interface SellerEvent {
  type: 'NEW_MESSAGE' | 'CONVERSATION_UPDATED' | 'ORDER_UPDATED' | 'MESSAGE_REACTION_UPDATED';
  sellerId: string;
  data: any;
}

// Map from sellerId -> Set of active WebSocket connections
const activeSockets = new Map<string, Set<ClientSocket>>();

let subscriber: Redis | null = null;
let publisher: Redis | null = null;
let isInitializing = false;

export function initEventBus() {
  if (subscriber || isInitializing) return;
  isInitializing = true;

  try {
    publisher = new Redis(env.REDIS_URL, { maxRetriesPerRequest: null, lazyConnect: true });
    subscriber = new Redis(env.REDIS_URL, { maxRetriesPerRequest: null, lazyConnect: true });

    publisher.on('error', (err) => {
      if (err?.message?.includes('Connection is closed')) return;
      console.warn('[EventBus] Redis publisher error:', err?.message);
    });
    subscriber.on('error', (err) => {
      if (err?.message?.includes('Connection is closed')) return;
      console.warn('[EventBus] Redis subscriber error:', err?.message);
    });

    publisher.connect().catch((err) => {
      console.warn('[EventBus] Redis publisher connect error:', err?.message);
    });

    subscriber
      .connect()
      .then(() => {
        subscriber?.subscribe('seller:events', (err) => {
          if (err) console.error('[EventBus] Redis subscribe error:', err);
        });

        subscriber?.on('message', (channel, message) => {
          if (channel !== 'seller:events') return;
          try {
            const event: SellerEvent = JSON.parse(message);
            const sockets = activeSockets.get(event.sellerId);
            if (sockets && sockets.size > 0) {
              const payload = JSON.stringify(event);
              for (const ws of sockets) {
                if (ws.readyState === 1 /* OPEN */) {
                  ws.send(payload);
                }
              }
            }
          } catch (err) {
            console.error('[EventBus] Failed to parse Redis event:', err);
          }
        });
      })
      .catch((err) => {
        console.warn('[EventBus] Redis subscriber connect error:', err?.message);
      });
  } catch (err) {
    console.warn('[EventBus] Failed to initialize Redis EventBus:', err);
  }
}

export function registerSellerSocket(sellerId: string, socket: ClientSocket) {
  initEventBus();
  let set = activeSockets.get(sellerId);
  if (!set) {
    set = new Set();
    activeSockets.set(sellerId, set);
  }
  set.add(socket);

  socket.on('close', () => {
    const s = activeSockets.get(sellerId);
    if (s) {
      s.delete(socket);
      if (s.size === 0) activeSockets.delete(sellerId);
    }
  });
}

export async function broadcastSellerEvent(event: SellerEvent) {
  initEventBus();

  // 1. Відправляємо на локальні відкриті вебсокети негайно
  const localSockets = activeSockets.get(event.sellerId);
  if (localSockets && localSockets.size > 0) {
    const payload = JSON.stringify(event);
    for (const ws of localSockets) {
      if (ws.readyState === 1 /* OPEN */) {
        ws.send(payload);
      }
    }
  }

  // 2. Публікуємо в Redis Pub/Sub, щоб інші воркери/процеси отримали подію
  if (publisher) {
    try {
      await publisher.publish('seller:events', JSON.stringify(event));
    } catch {
      // ignore
    }
  }
}

// ─── Autopilot payloads (contracts/events.md) ───────────────────────────────

export interface NewMessageEvent extends SellerEvent {
  type: 'NEW_MESSAGE';
  data: {
    conversationId: string;
    message: { id: string; sender: ChatSender; text: string; time: string; type: 'text' };
  };
}

export interface ConversationUpdatedEvent extends SellerEvent {
  type: 'CONVERSATION_UPDATED';
  data: { conversationId: string; pauseReason?: PauseReason | null; [field: string]: unknown };
}

type StoredMessage = Pick<Message, 'id' | 'senderType' | 'text' | 'createdAt'>;

/** NEW_MESSAGE with the history's sender mapping: `ai` only while Autopilot is available (ADR-0008). */
export function buildNewMessageEvent(
  sellerId: string,
  conversationId: string,
  message: StoredMessage,
  available: boolean
): NewMessageEvent {
  return {
    type: 'NEW_MESSAGE',
    sellerId,
    data: {
      conversationId,
      message: {
        id: message.id,
        sender: toChatSender(message.senderType, available),
        text: message.text || '',
        time: new Date(message.createdAt).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' }),
        type: 'text',
      },
    },
  };
}

/**
 * CONVERSATION_UPDATED. `pauseReason` is sent only when the write set or cleared the pause
 * (`undefined` = untouched) and only while Autopilot is available; `null` means resumed.
 */
export function buildConversationUpdatedEvent(
  sellerId: string,
  conversationId: string,
  fields: Record<string, unknown>,
  pauseReason: Conversation['pauseReason'] | undefined,
  available: boolean
): ConversationUpdatedEvent {
  return {
    type: 'CONVERSATION_UPDATED',
    sellerId,
    data: {
      conversationId,
      ...fields,
      ...(available && pauseReason !== undefined ? { pauseReason: toPauseReason(pauseReason) } : {}),
    },
  };
}

/** One message write → NEW_MESSAGE, then CONVERSATION_UPDATED. */
export async function publishMessageWrite(input: {
  sellerId: string;
  conversationId: string;
  message: StoredMessage;
  conversation: Record<string, unknown>;
  pauseReason?: Conversation['pauseReason'];
  available: boolean;
}) {
  const { sellerId, conversationId, message, conversation, pauseReason, available } = input;
  await broadcastSellerEvent(buildNewMessageEvent(sellerId, conversationId, message, available));
  await broadcastSellerEvent(buildConversationUpdatedEvent(sellerId, conversationId, conversation, pauseReason, available));
}
