---
status: Draft
owner: "Oleksii B"
reviewers: ["Tech Lead"]
updated_at: "2026-10-31"
feature_size: "M"
---

# Data model — autopilot-setup

Brownfield delta on three existing tables. No new table. Conventions follow the repo (`packages/db/src/schema.ts`, `packages/db/drizzle/0000–0003`): snake_case columns, prefixed text PKs, `timestamp` without time zone, `pgEnum` with UPPER_CASE values, `DEFAULT … NOT NULL` on booleans, no `CHECK` constraints and no triggers. Decisions come from [ADR-0003](adr/0003-record-pause-as-nullable-reason.md), [ADR-0004](adr/0004-store-autopilot-settings-on-sellers-row.md), [ADR-0005](adr/0005-gate-autopilot-by-rollout-stage-and-shop-admission.md) and [ADR-0008](adr/0008-mark-bot-messages-with-ai-agent-sender-type.md).

**Aggregates.** **Shop** (`sellers`, root) owns the Autopilot switch, the early-access admission and both linked files. **Conversation** (`conversations`, root of its messages, belongs to a Shop) owns its pause. **Message** (`messages`) belongs to a Conversation; its existing `sender_type` carries authorship (`AI_AGENT` = bot-written).

## ER diagram

```mermaid
erDiagram
    sellers ||--o{ conversations : owns
    conversations ||--o{ messages : contains
    sellers {
        text id PK
        text ig_user_id "UNIQUE, existing"
        text ig_access_token "NULL means Instagram disconnected, existing"
        boolean autopilot_enabled "new"
        boolean autopilot_admitted "new"
        text terms_doc_url "new"
        text terms_doc_file_id "new"
        timestamp terms_doc_checked_at "new"
        text stock_sheet_url "new"
        text stock_sheet_file_id "new"
        timestamp stock_sheet_checked_at "new"
    }
    conversations {
        text id PK
        text seller_id FK
        timestamp last_message_at "existing"
        conversation_pause_reason pause_reason "new, NULL means not paused"
        timestamp paused_at "new"
        boolean is_autopilot_enabled "dropped in 04"
    }
    messages {
        text id PK
        text conversation_id FK
        message_sender sender_type "existing, AI_AGENT means bot-written"
        timestamp created_at "existing"
    }
```

## Entities

### `sellers` (Shop, aggregate root) — 8 new columns

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `autopilot_enabled` | boolean | NOT NULL DEFAULT false | The Shop's Autopilot switch (AC-01, AC-02). Only Autopilot routes write it. The deauthorize webhook leaves it alone (AC-05b). |
| `autopilot_admitted` | boolean | NOT NULL DEFAULT false | Early-access admission, set and cleared by `autopilot-admin.ts` (ADR-0005). Revoking keeps the switch and the links. |
| `terms_doc_url` | text | NULL | The Terms Doc link as the Seller pasted it, kept only after a readable check (AC-09, AC-11). |
| `terms_doc_file_id` | text | NULL | Google file id parsed from the link. The check builds the export address from this id (ADR-0006). |
| `terms_doc_checked_at` | timestamp | NULL | Time of the last readable check (AC-09, AC-13). |
| `stock_sheet_url` | text | NULL | Same as `terms_doc_url`, for the Stock Sheet (AC-10). |
| `stock_sheet_file_id` | text | NULL | Same as `terms_doc_file_id`. |
| `stock_sheet_checked_at` | timestamp | NULL | Same as `terms_doc_checked_at`. |

**Aggregate root:** root (Shop).
**Link status is derived, not stored** (ADR-0004): «readable» with `<file>_checked_at` when `<file>_url` is set, otherwise «not linked» (AC-11b: no other states). The three columns of a file are written together or cleared together, in one `UPDATE` (link saved: all three set; link removed: all three NULL, AC-14; failed check: none touched, AC-11/AC-11b). The repo uses no `CHECK` constraints, so the application enforces this, not the database.
**«Instagram connected»** is the existing `ig_access_token IS NOT NULL`, which the deauthorize webhook clears (`routes/webhooks.ts:247`). No new column.
**Access patterns:** card read, switch and link writes, and the `canBotSpeak` Shop read all go by PK `id` (the signed-in Seller's own row, AC-06). The deauthorize lookup goes by `ig_user_id`, served by the existing `sellers_ig_user_id_unique` index.
**Constraints:** no new ones. The existing PK and the UNIQUE on `email` and `ig_user_id` are unchanged.

### `conversations` (Conversation) — 2 new columns, 1 dropped

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `pause_reason` | `conversation_pause_reason` enum (`SELLER`, `NEEDS_PERSON`) | NULL | NULL = not paused (ADR-0003). Every existing row gets NULL, so AC-03 needs no backfill. Written only by the seed script in this slice; by the bot (step 2) and takeover (step 3) later. Never written by the meta-worker or the switch (AC-03, AC-04). |
| `paused_at` | timestamp | NULL | When the current pause started. Set together with `pause_reason`, cleared together with it. |
| `is_autopilot_enabled` | boolean | NOT NULL DEFAULT false | **Dropped** by `04` (contract, next deploy). Its values are not carried over as pauses (AC-03). |

**Aggregate root:** Conversation, which belongs to the Shop (`seller_id` FK, `ON DELETE CASCADE`, existing).
**Access patterns:** chat list = the Shop's conversations, newest first (`routes/conversations.ts:39-42`) → `conversations_seller_id_last_message_at_idx`. The thread header and `canBotSpeak` read by PK `id`, scoped by `seller_id`, so the PK suffices. No index on `pause_reason`: sorting and filtering by pause are out of scope (AC-17).
**Constraints:** no new ones. «Reason without time» and «time without reason» are kept out by the application, which writes both together (same reasoning as `sellers`).

### `messages` (Message) — no column change

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `sender_type` | `message_sender` enum | NOT NULL | Existing. `AI_AGENT` (already in the enum since `0000`) = bot-written (ADR-0008). No migration for the value. |

**Aggregate root:** Conversation (`conversation_id` FK, `ON DELETE CASCADE`, existing).
**Access patterns:** history = the conversation's messages in time order (`routes/conversations.ts:120-124`) → `messages_conversation_id_created_at_idx`. Echo de-duplication (`meta-worker.ts:222-233`, by conversation, newest first) uses the same index (a backward scan).

## Indexes

| Index | Columns | Query it serves |
|---|---|---|
| `conversations_seller_id_last_message_at_idx` | `conversations (seller_id, last_message_at DESC)` | Chat list: `WHERE seller_id = $shop ORDER BY last_message_at DESC` (sad §6 «Seller opens the chat list», AC-16, AC-17). Also covers the `seller_id` FK, which has no index today. |
| `messages_conversation_id_created_at_idx` | `messages (conversation_id, created_at)` | History: `WHERE conversation_id = $id ORDER BY created_at` (sad §6 «Seller opens … a conversation», AC-15). Also covers the `conversation_id` FK, which has no index today. |
| `sellers_ig_user_id_unique` *(existing)* | `sellers (ig_user_id)` | Deauthorize lookup `WHERE ig_user_id = $account` (sad §6 «Instagram disconnected and reconnected», AC-05b). No new index. |

## Migrations (staged)

Staged under [`migrations/`](migrations/), not in the live `packages/db/drizzle/`. `implement` promotes each pair in ordinal order (see the audit for how promotion works with drizzle-kit).

| Ordinal | Kind | What | Ships with |
|---|---|---|---|
| `01_add_autopilot_to_sellers` | expand | 8 nullable/defaulted columns on `sellers` | release A |
| `02_add_pause_reason_to_conversations` | expand | enum `conversation_pause_reason`, `pause_reason`, `paused_at` | release A |
| `03_index_chat_reads` | index | the two indexes above | release A |
| `04_drop_is_autopilot_enabled_from_conversations` | contract | drop `conversations.is_autopilot_enabled` | release B, the first deploy after no running code references the column |

Expand/contract: the owner decided (2026-10-31) to split the drop off, where ADR-0003 has it in the same migration. During a Coolify redeploy the old `api` container keeps running while the new one migrates, and the old meta-worker inserts `is_autopilot_enabled` explicitly (`meta-worker.ts:186`). No backfill step is needed, because NULL already means «not paused».

## Test fixtures

The repo inserts fixtures inline in `beforeAll` with Drizzle and `.onConflictDoNothing()` (`apps/api/test/integration/webhooks.test.ts:15-21`), with no factory layer. New tests follow the same form:

- Shop with Autopilot available: `insert(sellers).values({ id: 'seller_autopilot_test', email: 'user-autopilot@example.test', igUserId: 'ig_autopilot_test', igAccessToken: 'test-token', autopilotAdmitted: true })`.
- Variants: `autopilotEnabled: true`; `igAccessToken: null` (Instagram disconnected, AC-05, AC-05b); a readable Terms Doc (`termsDocUrl: 'https://docs.google.com/document/d/test-doc-id/edit'`, `termsDocFileId: 'test-doc-id'`, `termsDocCheckedAt: new Date()`).
- Conversations: N rows `conv_seller_autopilot_test_<n>` with `pauseReason` `null`, `'SELLER'` and `'NEEDS_PERSON'` (+ `pausedAt`). These are the fixtures for QG-1 (the accuracy test over N conversations, AC-04).
- Messages: one `senderType: 'AI_AGENT'` and one `'SELLER'` in the same conversation (AC-15).
- Staging seed data (AC-15..AC-17) comes from `apps/api/scripts/autopilot-admin.ts`, not from migrations. It uses the same `example.test` / `Test User` rule.
