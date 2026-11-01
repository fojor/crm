---
id: T1
title: "Promote expand migrations 01–03: Autopilot columns, pause reason, chat-read indexes"
layer: "migration"
deps: []
blocks: ["T2", "T5", "T7", "T8", "T11", "T17"]
acs: ["AC-03"]
files_hint:
  - "docs/features/autopilot-setup/migrations/01_add_autopilot_to_sellers.up.sql"
  - "docs/features/autopilot-setup/migrations/01_add_autopilot_to_sellers.down.sql"
  - "docs/features/autopilot-setup/migrations/02_add_pause_reason_to_conversations.up.sql"
  - "docs/features/autopilot-setup/migrations/02_add_pause_reason_to_conversations.down.sql"
  - "docs/features/autopilot-setup/migrations/03_index_chat_reads.up.sql"
  - "docs/features/autopilot-setup/migrations/03_index_chat_reads.down.sql"
  - "packages/db/src/schema.ts"
  - "packages/db/drizzle/"
owner: "Oleksii B"
estimate: "S"
context_budget: "M"   # 51 inlined lines
status: "done"
step: "COMMIT"
---

<!-- Self-contained task: work from what is inlined here. If a slice is insufficient, ambiguous,
or contradicts the code in front of you, open the named file for the full text and follow that.
Do not invent the missing part. Every inline is a snapshot from 2026-10-31; the source wins. -->

# T1 — Promote expand migrations 01–03: Autopilot columns, pause reason, chat-read indexes

## Place in the sequence

- **Blocked by:** nothing — starts immediately
- **Blocks:** T2 — Implement Autopilot availability, canBotSpeak and the sender/pause mappings · T5 — Add GET /api/seller/autopilot and PUT /api/seller/autopilot/enabled · T7 — Stop the meta-worker writing is_autopilot_enabled; new conversations start not paused · T8 — Expose the ai sender and pauseReason in the chat list and history endpoints · T11 — Add the owner's autopilot-admin script: admit, revoke and staging-only seed · T17 — Prove the bot-may-speak accuracy over N conversations (integration)
- **Wave:** 1 — first wave, no prerequisites.
- **Lane:** shares files with T18 (`packages/db/drizzle/`, `packages/db/src/schema.ts`) — serialized, not parallel.
- `layer: migration` — always serialized by `implement` in migration order.

## Why (user story)

> **As a** Seller
> **I want** to turn Autopilot on and off for my Shop
> **So that** the bot may answer Customers when I am not there, and stops when I say so
>
> — `spec.md §4, US-01, verbatim` · full text: [spec.md](../spec.md)

This task creates the storage every later task reads: the Shop's switch, admission and file columns, and the conversation's nullable pause reason that makes «not paused» the default.

## Inlined context

> **Promote through the generator. Do not copy the files.** drizzle's migrator needs the journal entry, and the next `generate` needs the snapshot. Edit `packages/db/src/schema.ts` (the delta is in `data-model.md`: 8 `sellers` columns, the `conversation_pause_reason` pgEnum, 2 `conversations` columns, 2 `index()` entries in the table callbacks), then run `pnpm db:generate`.
>   - Release A: one generated file covering staged `01–03`.
>
> — `_audit/data-model-2026-10-31.md §Promote-time convention hint, release A, abridged` · full text: [data-model-2026-10-31.md](../_audit/data-model-2026-10-31.md)

> drizzle has no down migrations. The `.down.sql` files are manual rollback scripts (run with `psql`, then delete the matching `drizzle.__drizzle_migrations` row).
>
> — `_audit/data-model-2026-10-31.md §Promote-time convention hint, rollback, verbatim` · full text: [data-model-2026-10-31.md](../_audit/data-model-2026-10-31.md)

> **Chosen:** Option 1. A single nullable column makes «paused without a reason» and «a reason without a pause» unrepresentable, keeps the chat list a single-table read, and drops the misleading boolean so nobody reads it as a pause again.
>
> — `adr/0003-record-pause-as-nullable-reason.md §Decision outcome, ADR-0003, verbatim` · full text: [0003-record-pause-as-nullable-reason.md](../adr/0003-record-pause-as-nullable-reason.md)

> **Hard rule:** `04` ships in the deploy after the code stops referencing the column (`meta-worker.ts:186`, `routes/conversations.ts:87`, `apps/dashboard/src/types.ts:29`, `client.ts:144,155,166`, `ActiveChat.test.tsx:17`).
>
> — `_audit/data-model-2026-10-31.md §Convention deviations, 1 expand/contract, abridged` · full text: [data-model-2026-10-31.md](../_audit/data-model-2026-10-31.md)

> **Hard rule:** Verify on staging that the generated migration applied and that no boot DDL re-creates the column; `data-model` checks `db.ts` for the touched tables
>
> — `sad.md §11, R4, abridged` · full text: [sad.md](../sad.md)

**Fallback:** insufficient or contradicted by the code → read the named file in full ([spec.md](../spec.md) · [sad.md](../sad.md) · [data-model.md](../data-model.md) · [openapi.yaml](../contracts/openapi.yaml) · [adr/](../adr/)) and follow it. Do not guess.

## Data delta

| Table | Column / object | Type | Constraints | Change |
|---|---|---|---|---|
| `sellers` | `autopilot_enabled` | boolean | NOT NULL DEFAULT false | added |
| `sellers` | `autopilot_admitted` | boolean | NOT NULL DEFAULT false | added |
| `sellers` | `terms_doc_url` · `terms_doc_file_id` | text | NULL | added |
| `sellers` | `terms_doc_checked_at` | timestamp | NULL | added |
| `sellers` | `stock_sheet_url` · `stock_sheet_file_id` | text | NULL | added |
| `sellers` | `stock_sheet_checked_at` | timestamp | NULL | added |
| — | `conversation_pause_reason` | pgEnum (`SELLER`, `NEEDS_PERSON`) | — | added |
| `conversations` | `pause_reason` | `conversation_pause_reason` | NULL (NULL = not paused) | added |
| `conversations` | `paused_at` | timestamp | NULL | added |
| `conversations` | `is_autopilot_enabled` | boolean | NOT NULL DEFAULT false | **kept** in `schema.ts` until T18 |
| index | `conversations_seller_id_last_message_at_idx` | `(seller_id, last_message_at DESC)` | — | added |
| index | `messages_conversation_id_created_at_idx` | `(conversation_id, created_at)` | — | added |

— `data-model.md §Entities + §Indexes, sellers / conversations, abridged` · full text: [data-model.md](../data-model.md)

Staged pairs (reference SQL — the generated drizzle file is canonical): `migrations/01_add_autopilot_to_sellers.{up,down}.sql`, `migrations/02_add_pause_reason_to_conversations.{up,down}.sql`, `migrations/03_index_chat_reads.{up,down}.sql`.

## API contract

Internal — no API surface.

## Acceptance criteria

### AC-03 (US-01) — domain invariant

> **Given** a Shop with Autopilot on
> **When** a Customer starts a new conversation, or writes in an existing conversation that was never paused
> **Then** that conversation counts as active for the bot without any action from the Seller — the invariant «a conversation is active unless paused». Every conversation that exists when this slice is released starts as not paused; today's per-conversation «bot off» value is not carried over as a pause
>
> — `spec.md §5, AC-03, verbatim` · full text: [spec.md](../spec.md)

## Checklist

- [ ] Add the 8 `sellers` columns, the `conversationPauseReason` pgEnum, `conversations.pauseReason` / `pausedAt` and the 2 `index()` entries — `packages/db/src/schema.ts` (leave `isAutopilotEnabled` in place; T18 removes it).
- [ ] Run `pnpm db:generate`; confirm the new `packages/db/drizzle/NNNN_*.sql` matches staged `01–03` statement for statement (guards optional) — `packages/db/drizzle/`.
- [ ] Check `apps/api/src/plugins/db.ts` boot DDL touches none of these columns (R4).
- [ ] Write a migration test: apply on a scratch DB, assert every pre-existing conversation has `pause_reason IS NULL` and every seller `autopilot_enabled = false`, then run the staged `03→01` downs and assert the baseline schema.

## Edge cases

| Case | Behaviour |
|---|---|
| Existing conversation whose `is_autopilot_enabled` was true | Still `pause_reason IS NULL` — the old value is not carried over (AC-03) |
| Migration run twice | No-op: staged SQL is guarded; generated file is applied once by the journal |
| Rollback | Downs drop the new columns and every recorded pause (data loss by design) |
| `runMigrations` fails at boot | Only a warning today (`index.ts:8-10`) — verify on staging that it applied (R4) |

## Definition of Done

- [ ] Generated migration applies on a fresh DB with `0000–0003` and matches staged `01–03`
- [ ] Migration test proves existing conversations start not paused (AC-03) and the downs restore the baseline
- [ ] `pnpm --filter api check-types` green with `isAutopilotEnabled` still in `schema.ts`
- [ ] every Hard Rule inlined above still holds
- [ ] lint + vet clean
