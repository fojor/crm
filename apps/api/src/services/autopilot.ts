import { DbClient, Seller, Conversation, Message, sellers, conversations, eq, and } from '@crm/db';
import { env } from '../config/env';

export type AutopilotStage = 'off' | 'early_access' | 'all';
export type ChatSender = 'customer' | 'seller' | 'ai';
export type PauseReason = 'seller' | 'needs_person';

export type BotSpeakDecision =
  | { allowed: true }
  | { allowed: false; reason: 'not_available' | 'autopilot_off' | 'instagram_disconnected' | 'not_found' }
  | { allowed: false; reason: 'paused'; pauseReason: PauseReason };

type ShopRow = Pick<Seller, 'autopilotAdmitted' | 'autopilotEnabled' | 'igAccessToken'>;
type ConversationRow = Pick<Conversation, 'pauseReason'>;

/** Stage `all`, or stage `early_access` and the Shop admitted (ADR-0005). */
export function isAutopilotAvailable(stage: AutopilotStage, admitted: boolean): boolean {
  return stage === 'all' || (stage === 'early_access' && admitted);
}

/**
 * The one bot-may-speak rule (ADR-0002): available ∧ on ∧ Instagram connected ∧ not paused,
 * evaluated from the current rows on every decision. Nothing «active» is stored.
 */
export function canBotSpeak(input: {
  stage: AutopilotStage;
  shop: ShopRow;
  conversation: ConversationRow;
}): BotSpeakDecision {
  const { stage, shop, conversation } = input;
  if (!isAutopilotAvailable(stage, shop.autopilotAdmitted)) return { allowed: false, reason: 'not_available' };
  if (!shop.autopilotEnabled) return { allowed: false, reason: 'autopilot_off' };
  if (!shop.igAccessToken) return { allowed: false, reason: 'instagram_disconnected' };
  const pauseReason = toPauseReason(conversation.pauseReason);
  if (pauseReason) return { allowed: false, reason: 'paused', pauseReason };
  return { allowed: true };
}

/** Reads the Shop row and the Shop's conversation by PK; writes nothing. */
export async function canBotSpeakFor(
  db: DbClient,
  sellerId: string,
  conversationId: string,
  stage: AutopilotStage = env.AUTOPILOT_ROLLOUT
): Promise<BotSpeakDecision> {
  const [shop] = await db
    .select({
      autopilotAdmitted: sellers.autopilotAdmitted,
      autopilotEnabled: sellers.autopilotEnabled,
      igAccessToken: sellers.igAccessToken,
    })
    .from(sellers)
    .where(eq(sellers.id, sellerId))
    .limit(1);
  const [conversation] = await db
    .select({ pauseReason: conversations.pauseReason })
    .from(conversations)
    .where(and(eq(conversations.id, conversationId), eq(conversations.sellerId, sellerId)))
    .limit(1);
  if (!shop || !conversation) return { allowed: false, reason: 'not_found' };
  return canBotSpeak({ stage, shop, conversation });
}

/** `AI_AGENT` is `ai` only while Autopilot is available; otherwise it shows as the Shop (ADR-0008). */
export function toChatSender(senderType: Message['senderType'], available: boolean): ChatSender {
  if (senderType === 'CUSTOMER') return 'customer';
  if (senderType === 'AI_AGENT' && available) return 'ai';
  return 'seller';
}

/** `SELLER` → `seller`, `NEEDS_PERSON` → `needs_person`, NULL → not paused (ADR-0003). */
export function toPauseReason(value: Conversation['pauseReason']): PauseReason | null {
  if (value === 'SELLER') return 'seller';
  if (value === 'NEEDS_PERSON') return 'needs_person';
  return null;
}
