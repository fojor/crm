/**
 * Owner's Autopilot admin (run from the Coolify shell of the api service):
 *   pnpm --filter @crm/api autopilot:admin admit  <sellerId>   — admit a Shop to early access
 *   pnpm --filter @crm/api autopilot:admin revoke <sellerId>   — clear the admission; switch and links kept
 *   pnpm --filter @crm/api autopilot:admin seed   <sellerId> [conversationId]
 *       — staging only: without conversationId, two fixed-id seeded conversations (AI message + both pauses);
 *         with conversationId, one AI message + NEEDS_PERSON pause on that existing conversation of the Shop
 */
import { getDb, DbClient, sellers, conversations, messages, eq } from '@crm/db';
import { env } from '../src/config/env';
import { isAutopilotAvailable } from '../src/services/autopilot';
import { publishMessageWrite } from '../src/services/events';

type AppEnv = typeof env.APP_ENV;
type Result = { ok: boolean; message: string };

const NO_SUCH_SHOP: Result = { ok: false, message: 'No such Shop' };

async function findShop(db: DbClient, sellerId: string) {
  const [shop] = await db.select().from(sellers).where(eq(sellers.id, sellerId)).limit(1);
  return shop;
}

async function setAdmission(db: DbClient, sellerId: string, admitted: boolean): Promise<Result> {
  if (!(await findShop(db, sellerId))) return NO_SUCH_SHOP;
  await db.update(sellers).set({ autopilotAdmitted: admitted, updatedAt: new Date() }).where(eq(sellers.id, sellerId));
  return { ok: true, message: `${admitted ? 'Admitted' : 'Revoked'} ${sellerId}` };
}

export const admitShop = (db: DbClient, sellerId: string) => setAdmission(db, sellerId, true);
export const revokeShop = (db: DbClient, sellerId: string) => setAdmission(db, sellerId, false);

const PUBLISH_TIMEOUT_MS = 2000;

/** Publish live events, but never hang the CLI on an unresponsive Redis; the DB rows stay either way. */
async function publishOrWarn(input: Parameters<typeof publishMessageWrite>[0]): Promise<void> {
  let timer: NodeJS.Timeout | undefined;
  const timedOut = new Promise<'timeout'>((resolve) => {
    timer = setTimeout(() => resolve('timeout'), PUBLISH_TIMEOUT_MS);
  });
  try {
    const outcome = await Promise.race([publishMessageWrite(input).then(() => 'sent' as const), timedOut]);
    if (outcome === 'timeout') {
      console.warn("Live events not sent: Redis did not answer; the dashboard's polling fallback will pick the rows up");
    }
  } finally {
    clearTimeout(timer);
  }
}

/** Appends one AI message and the NEEDS_PERSON pause to an existing conversation of the Shop. */
async function seedExisting(db: DbClient, sellerId: string, conversationId: string, available: boolean): Promise<Result> {
  const [conv] = await db.select().from(conversations).where(eq(conversations.id, conversationId)).limit(1);
  if (!conv || conv.sellerId !== sellerId) return { ok: false, message: `No such conversation «${conversationId}» in this Shop` };

  const createdAt = new Date();
  const message = {
    id: `msg_autopilot_seed_${conversationId}_${createdAt.getTime()}`,
    senderType: 'AI_AGENT' as const,
    text: 'Дякую за питання! Менеджер відповість вам найближчим часом.',
  };
  await db.insert(messages).values({ ...message, conversationId, createdAt });
  await db
    .update(conversations)
    .set({ pauseReason: 'NEEDS_PERSON', pausedAt: createdAt, lastMessageText: message.text, lastMessageAt: createdAt })
    .where(eq(conversations.id, conversationId));

  await publishOrWarn({
    sellerId,
    conversationId,
    message: { ...message, createdAt },
    conversation: { lastMessageText: message.text },
    pauseReason: 'NEEDS_PERSON',
    available,
  });
  return { ok: true, message: `Seeded an AI message and NEEDS_PERSON pause on ${conversationId}` };
}

/** Seeded records for AC-15..AC-17 on staging; fixed ids make a second run a no-op. */
export async function seedShop(db: DbClient, sellerId: string, appEnv: AppEnv, conversationId?: string): Promise<Result> {
  const shop = await findShop(db, sellerId);
  if (!shop) return NO_SUCH_SHOP;
  if (appEnv !== 'staging') return { ok: false, message: 'Refused: seeding runs on staging only (APP_ENV=staging)' };

  const available = isAutopilotAvailable(env.AUTOPILOT_ROLLOUT, shop.autopilotAdmitted);
  if (conversationId) return seedExisting(db, sellerId, conversationId, available);

  const now = Date.now();
  const seeds = [
    {
      conversationId: `conv_autopilot_seed_${sellerId}_seller`,
      pauseReason: 'SELLER' as const,
      message: { id: `msg_autopilot_seed_${sellerId}_seller`, senderType: 'SELLER' as const, text: 'Зараз уточню і відповім сам.' },
    },
    {
      conversationId: `conv_autopilot_seed_${sellerId}_person`,
      pauseReason: 'NEEDS_PERSON' as const,
      message: {
        id: `msg_autopilot_seed_${sellerId}_ai`,
        senderType: 'AI_AGENT' as const,
        text: 'Дякую за питання! Менеджер відповість вам найближчим часом.',
      },
    },
  ];

  for (const [i, seed] of seeds.entries()) {
    const createdAt = new Date(now + i * 1000);
    await db
      .insert(conversations)
      .values({
        id: seed.conversationId,
        sellerId,
        customerIgId: `seed_customer_${i + 1}`,
        customerUsername: 'Test User',
        lastMessageText: seed.message.text,
        lastMessageAt: createdAt,
        pauseReason: seed.pauseReason,
        pausedAt: createdAt,
      })
      .onConflictDoNothing();
    await db
      .insert(messages)
      .values({ ...seed.message, conversationId: seed.conversationId, createdAt })
      .onConflictDoNothing();

    await publishOrWarn({
      sellerId,
      conversationId: seed.conversationId,
      message: { ...seed.message, createdAt },
      conversation: { lastMessageText: seed.message.text },
      pauseReason: seed.pauseReason,
      available,
    });
  }
  return { ok: true, message: `Seeded ${seeds.length} conversations for ${sellerId}` };
}

export async function runAdminCommand(db: DbClient, args: string[], appEnv: AppEnv): Promise<Result> {
  const [command, sellerId, conversationId] = args;
  if (!sellerId) return { ok: false, message: 'Usage: autopilot-admin <admit|revoke|seed> <sellerId> [conversationId (seed only)]' };
  if (command === 'admit') return admitShop(db, sellerId);
  if (command === 'revoke') return revokeShop(db, sellerId);
  if (command === 'seed') return seedShop(db, sellerId, appEnv, conversationId);
  return { ok: false, message: `Unknown command «${command}». Use admit, revoke or seed` };
}

if (process.argv[1]?.endsWith('autopilot-admin.ts')) {
  runAdminCommand(getDb(env.DATABASE_URL), process.argv.slice(2), env.APP_ENV)
    .then((result) => {
      console.log(result.message);
      process.exit(result.ok ? 0 : 1);
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
