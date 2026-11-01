import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { reachable } from '../helpers/db-reachable';

// postgres + drizzle-orm are dependencies of @crm/db, not of the api — resolve them from there.
const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '../../../..');
const dbRequire = createRequire(path.join(repoRoot, 'packages/db/package.json'));
const postgres = dbRequire('postgres');
const { drizzle } = dbRequire('drizzle-orm/postgres-js');
const { migrate } = dbRequire('drizzle-orm/postgres-js/migrator');

const drizzleDir = path.join(repoRoot, 'packages/db/drizzle');
const stagedDir = path.join(repoRoot, 'docs/features/autopilot-setup/migrations');
const BASELINE_TAGS = 4; // 0000–0003: the schema before autopilot-setup
const RELEASE_A_TAGS = BASELINE_TAGS + 1; // one generated file for staged 01–03

const adminUrl = process.env.DATABASE_URL || 'postgresql://crm_user:crm_password@localhost:5432/crm_db';
const scratchName = `crm_autopilot_mig_${Date.now()}`;
const scratchUrl = adminUrl.replace(/\/[^/]+$/, `/${scratchName}`);

/** A copy of the drizzle folder holding only the first `count` journal entries. */
function migrationsUpTo(count: number): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'drizzle-'));
  const journal = JSON.parse(fs.readFileSync(path.join(drizzleDir, 'meta/_journal.json'), 'utf8'));
  journal.entries = journal.entries.slice(0, count);
  fs.mkdirSync(path.join(dir, 'meta'));
  fs.writeFileSync(path.join(dir, 'meta/_journal.json'), JSON.stringify(journal));
  for (const e of journal.entries) {
    fs.copyFileSync(path.join(drizzleDir, `${e.tag}.sql`), path.join(dir, `${e.tag}.sql`));
  }
  return dir;
}

async function applyUpTo(sql: any, count: number) {
  await migrate(drizzle(sql), { migrationsFolder: migrationsUpTo(count) });
}

async function columns(sql: any, table: string): Promise<string[]> {
  const rows = await sql`SELECT column_name FROM information_schema.columns WHERE table_name = ${table}`;
  return rows.map((r: any) => r.column_name).sort();
}

async function indexes(sql: any): Promise<string[]> {
  const rows = await sql`SELECT indexname FROM pg_indexes WHERE schemaname = 'public'`;
  return rows.map((r: any) => r.indexname);
}

async function pauseReasonTypeExists(sql: any): Promise<boolean> {
  const rows = await sql`SELECT 1 FROM pg_type WHERE typname = 'conversation_pause_reason'`;
  return rows.length > 0;
}

describe.skipIf(!(await reachable))('autopilot-setup expand migration (staged 01–03)', () => {
  let admin: any;
  let sql: any;
  let baseline: { sellers: string[]; conversations: string[]; indexes: string[] };

  beforeAll(async () => {
    admin = postgres(adminUrl, { max: 1, onnotice: () => {} });
    await admin.unsafe(`CREATE DATABASE "${scratchName}"`);
    sql = postgres(scratchUrl, { max: 1, onnotice: () => {} });

    // The schema and data as they stand before release A.
    await applyUpTo(sql, BASELINE_TAGS);
    baseline = {
      sellers: await columns(sql, 'sellers'),
      conversations: await columns(sql, 'conversations'),
      indexes: await indexes(sql),
    };
    await sql`INSERT INTO sellers (id, email) VALUES ('s_mig_1', 'mig1@test.ua')`;
    await sql`INSERT INTO conversations (id, seller_id, customer_ig_id, is_autopilot_enabled)
              VALUES ('c_bot_on', 's_mig_1', 'cust_1', true), ('c_bot_off', 's_mig_1', 'cust_2', false)`;

    await applyUpTo(sql, RELEASE_A_TAGS);
  }, 60_000);

  afterAll(async () => {
    await sql?.end();
    await admin?.unsafe(`DROP DATABASE IF EXISTS "${scratchName}" WITH (FORCE)`);
    await admin?.end();
  });

  it('adds the 8 Autopilot columns to sellers', async () => {
    const added = (await columns(sql, 'sellers')).filter((c) => !baseline.sellers.includes(c));
    expect(added).toEqual(
      [
        'autopilot_admitted',
        'autopilot_enabled',
        'stock_sheet_checked_at',
        'stock_sheet_file_id',
        'stock_sheet_url',
        'terms_doc_checked_at',
        'terms_doc_file_id',
        'terms_doc_url',
      ].sort(),
    );
  });

  it('adds pause_reason and paused_at to conversations and keeps is_autopilot_enabled', async () => {
    const cols = await columns(sql, 'conversations');
    expect(cols.filter((c) => !baseline.conversations.includes(c))).toEqual(['pause_reason', 'paused_at']);
    expect(cols).toContain('is_autopilot_enabled');
    expect(await pauseReasonTypeExists(sql)).toBe(true);
  });

  it('adds the two chat-read indexes', async () => {
    const idx = await indexes(sql);
    expect(idx).toContain('conversations_seller_id_last_message_at_idx');
    expect(idx).toContain('messages_conversation_id_created_at_idx');
  });

  it('AC-03: every existing conversation starts not paused — the old bot flag is not carried over', async () => {
    const rows = await sql`SELECT id, pause_reason, paused_at FROM conversations ORDER BY id`;
    expect(rows).toEqual([
      { id: 'c_bot_off', pause_reason: null, paused_at: null },
      { id: 'c_bot_on', pause_reason: null, paused_at: null },
    ]);
  });

  it('every existing seller starts with Autopilot off, not admitted and no linked files', async () => {
    const [s] = await sql`SELECT autopilot_enabled, autopilot_admitted, terms_doc_url, stock_sheet_url
                          FROM sellers WHERE id = 's_mig_1'`;
    expect(s).toEqual({ autopilot_enabled: false, autopilot_admitted: false, terms_doc_url: null, stock_sheet_url: null });
  });

  it('the staged downs 03→01 restore the baseline schema', async () => {
    for (const f of ['03_index_chat_reads', '02_add_pause_reason_to_conversations', '01_add_autopilot_to_sellers']) {
      await sql.unsafe(fs.readFileSync(path.join(stagedDir, `${f}.down.sql`), 'utf8').replaceAll('--> statement-breakpoint', ''));
    }
    expect(await columns(sql, 'sellers')).toEqual(baseline.sellers);
    expect(await columns(sql, 'conversations')).toEqual(baseline.conversations);
    expect((await indexes(sql)).sort()).toEqual([...baseline.indexes].sort());
    expect(await pauseReasonTypeExists(sql)).toBe(false);
  });
});
