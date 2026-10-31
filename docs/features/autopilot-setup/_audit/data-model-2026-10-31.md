# Audit — data-model autopilot-setup (2026-10-31)

Mode: brownfield delta. Inputs: `spec.md` §5, `sad.md` §4/§5/§6/§8/§11, ADR-0003/0004/0005/0008, `docs/architecture-map.md` §Migrations, `packages/db/src/schema.ts`, `packages/db/drizzle/0000–0003`, `apps/api/src/plugins/db.ts`.

**The migrations are staged. They are not yet in the live `packages/db/drizzle/` tree; `implement` promotes them.**

## Staged migrations

| Pair | Release |
|---|---|
| `docs/features/autopilot-setup/migrations/01_add_autopilot_to_sellers.{up,down}.sql` | A |
| `docs/features/autopilot-setup/migrations/02_add_pause_reason_to_conversations.{up,down}.sql` | A |
| `docs/features/autopilot-setup/migrations/03_index_chat_reads.{up,down}.sql` | A |
| `docs/features/autopilot-setup/migrations/04_drop_is_autopilot_enabled_from_conversations.{up,down}.sql` | B (contract) |

## Promote-time convention hint

- The repo uses **drizzle-kit**: sequential `NNNN_<random_words>.sql`, plus `meta/_journal.json` and a `meta/NNNN_snapshot.json` per migration. The next value is about **`0004`** (release A) and **`0005`** (release B). `implement` assigns the real numbers at promotion, since another feature may promote first.
- **Promote through the generator. Do not copy the files.** drizzle's migrator needs the journal entry, and the next `generate` needs the snapshot. Edit `packages/db/src/schema.ts` (the delta is in `data-model.md`: 8 `sellers` columns, the `conversation_pause_reason` pgEnum, 2 `conversations` columns, 2 `index()` entries in the table callbacks), then run `pnpm db:generate`.
  - Release A: one generated file covering staged `01–03`.
  - Release B: remove `isAutopilotEnabled` from `schema.ts` and generate again. That file equals staged `04`.
- **Verified on 2026-10-31.** Running drizzle-kit generate on a scratch copy of the journal with exactly that `schema.ts` delta produces SQL that matches `01–03` and `04` statement for statement. The only difference is that the staged ADD COLUMN and CREATE TYPE statements carry `IF NOT EXISTS` / `duplicate_object` guards, which the generator omits. Hand-adding the guards to the generated file is optional; the generated file is canonical.
- drizzle has no down migrations. The `.down.sql` files are manual rollback scripts (run with `psql`, then delete the matching `drizzle.__drizzle_migrations` row).

## Verification run

On a throwaway `postgres:16-alpine` container: applied `0000–0003`, then staged `01→04` up, then `01→04` up again (all no-ops with NOTICEs), then `04→01` down. The schema after the downs equals the `0000–0003` baseline; the only difference is column order. An existing conversation row came out with `pause_reason IS NULL` (AC-03), and an existing seller with `autopilot_enabled = false`.

## Convention deviations (deliberate)

1. **Expand/contract instead of ADR-0003's «drop the old column in the same migration».** Owner decision, 2026-10-31. During a Coolify redeploy the old container's meta-worker still inserts `is_autopilot_enabled` (`meta-worker.ts:186`). `04` ships in the deploy after the code stops referencing the column (`meta-worker.ts:186`, `routes/conversations.ts:87`, `apps/dashboard/src/types.ts:29`, `client.ts:144,155,166`, `ActiveChat.test.tsx:17`). No backfill, because NULL already means «not paused». **Suggest amending ADR-0003's Option 1 wording** (or adding a note) so the ADR and the staged migrations agree. This run did not edit the ADR.
2. **Two indexes on existing tables in a blocking (non-concurrent) form.** drizzle's migrator applies pending migrations inside a single transaction, so `CREATE INDEX CONCURRENTLY` cannot run. At today's early-stage table sizes the lock is brief. Revisit if `messages` grows large before promotion.
3. **Idempotency guards** in the staged SQL (see the promote hint). Not a schema difference.

The other conventions follow the repo: snake_case, text PKs (no new tables), `timestamp` without time zone, `pgEnum` with UPPER_CASE values, `boolean DEFAULT … NOT NULL`, no `CHECK` constraints and no triggers. The «all three file columns set or all NULL» and «reason + paused_at together» invariants are enforced in the application, because the repo uses no `CHECK` constraints.

## Drift findings

- **schema.ts vs journal: none.** drizzle-kit generate against the current `schema.ts` reports «No schema changes».
- **Pre-existing, outside this feature:** `orders.seller_id` and `orders.conversation_id` are unindexed FKs. This feature does not touch `orders`, so no `_drift/` migration was proposed. Consider them in a future change to orders.
- **Pre-existing, now fixed by `03`:** `conversations.seller_id` and `messages.conversation_id` had no index.
- **Boot DDL (sad R4):** `apps/api/src/plugins/db.ts:15-34` touches none of the columns added or dropped here and does not re-create `is_autopilot_enabled`. R4 stays open for the runtime check: confirm on staging that `runMigrations` succeeded (`apps/api/src/index.ts:8-10` only warns on failure).
- **Domain type vs DB (ADR-0008, known):** the dashboard's `Message.sender` is `'seller' | 'customer'` while the enum has `AI_AGENT`, and `Conversation.isAutopilotEnabled` is to be replaced by `pauseReason`. These are code changes for `tasks`/`implement`, not schema drift.

## Breaking-change decompositions

- `conversations.is_autopilot_enabled` drop: expand (`02`, new columns) → no backfill needed → contract (`04`, next deploy).

## Seeds

- No bootstrap or lookup seeds. The enum values live in the type.
- Staging records for AC-15..AC-17 come from `apps/api/scripts/autopilot-admin.ts`. Fixtures are described in `data-model.md` §Test fixtures. All emails use `example.test`.

## Self-check (structural)

| Check | Result |
|---|---|
| Naming matches repo | Pass: snake_case columns, `<table>_<cols>_idx` index names (the repo had no index precedent; drizzle default style) |
| Down reversibility | Pass: every ADD COLUMN, CREATE TYPE and CREATE INDEX has a matching drop, and `04` down re-adds the column with its original definition; verified on Postgres 16 |
| FK indexes | Pass: no new FKs; the two FKs read by this feature are now indexed; the `orders` FKs are flagged above |
| Convention adherence | Pass, with the three deliberate deviations above |

## TBD

None in `data-model.md`.

## Next

`/sdd:api autopilot-setup`. The contract changes (new Autopilot routes, plus history and event payload changes), so `api` is not skippable.
