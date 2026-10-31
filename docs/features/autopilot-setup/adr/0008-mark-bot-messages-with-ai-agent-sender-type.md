---
status: Accepted
owner: "Oleksii B"
reviewers: ["Tech Lead"]
updated_at: "2026-10-31"
feature_size: "M"
ticket: "roadmap step 1 — autopilot-setup"
---

# 0008 — Mark bot-written messages with the AI_AGENT sender type end to end

- **Status:** Accepted
- **Date:** 2026-10-31
- **Deciders:** Oleksii B (owner), design session

## Context

The `message_sender` enum already has `AI_AGENT` (`packages/db/src/schema.ts:16`), but chat history maps every non-Customer message to `'seller'` (`apps/api/src/routes/conversations.ts:157`) and the dashboard `Message.sender` type has only `'seller' | 'customer'` (`apps/dashboard/src/types.ts:9`). This slice owns how a message is recorded as bot-written; roadmap step 2 only starts writing such messages. The dashboard must show the AI label on them, in history and in live updates (AC-15).

## Decision drivers

- AC-15: bot-written messages on the Shop's side with the AI label; Seller messages without it.
- spec §7 KPI: the night/weekend baseline measures the Seller's first reply — bot replies must not count as Seller replies.
- spec §1: «bot messages are … recorded as AI-authored» (brief §5 constraint).

## Considered options

1. **`sender_type = AI_AGENT` end to end** — history and the `NEW_MESSAGE` event carry a third sender value (`ai`), rendered on the Shop's side with the AI label.
2. **`sender_type = SELLER` plus an authorship flag** — a new `is_ai` column on `messages`, with the sender left as `SELLER`.

## Decision outcome

**Chosen:** Option 1. The enum value already exists (no migration), it gives one way to say «bot-written», and every «did the Seller reply» query excludes the bot without remembering an extra condition. Option 2 leaves `AI_AGENT` as an unused trap and makes every Seller-reply query depend on `AND NOT is_ai`.

## Consequences

**Positive**
- No schema change for messages; the KPI baseline query stays `sender_type = 'SELLER'`.

**Negative**
- Every place that branches on `SELLER` vs not-`CUSTOMER` must be reviewed (history mapping, `lastMessageText`, the dashboard bubble side `msg.sender === 'seller'` in `ActiveChat.tsx:276`).
- Echo de-duplication in `meta-worker.ts:222-267` compares only recent `SELLER` messages; when step 2 sends bot replies through Direct, their echoes would be saved again as `SELLER` unless de-duplication also matches `AI_AGENT` — recorded in §11 for step 2.

**Neutral**
- Seeded `AI_AGENT` records verify AC-15 in this slice (no bot sends yet).

## Links

- Spec: [[../spec.md]] AC-15, §7
- SAD: [[../sad.md]] §4, §6, §11
- Related ADR: [[0001-extend-existing-api-and-dashboard]]
