/**
 * Owner's Autopilot admin (run from the Coolify shell of the api service):
 *   pnpm --filter @crm/api autopilot:admin admit  <sellerId>   — admit a Shop to early access
 *   pnpm --filter @crm/api autopilot:admin revoke <sellerId>   — clear the admission; switch and links kept
 *   pnpm --filter @crm/api autopilot:admin seed   <sellerId>   — staging only: AI message + both pauses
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

/** Seeded records for AC-15..AC-17 on staging; fixed ids make a second run a no-op. */
export async function seedShop(db: DbClient, sellerId: string, appEnv: AppEnv): Promise<Result> {
  const shop = await findShop(db, sellerId);
  if (!shop) return NO_SUCH_SHOP;
  if (appEnv !== 'staging') return { ok: false, message: 'Refused: seeding runs on staging only (APP_ENV=staging)' };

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
  const available = isAutopilotAvailable(env.AUTOPILOT_ROLLOUT, shop.autopilotAdmitted);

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

    await publishMessageWrite({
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
  const [command, sellerId] = args;
  if (!sellerId) return { ok: false, message: 'Usage: autopilot-admin <admit|revoke|seed> <sellerId>' };
  if (command === 'admit') return admitShop(db, sellerId);
  if (command === 'revoke') return revokeShop(db, sellerId);
  if (command === 'seed') return seedShop(db, sellerId, appEnv);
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
