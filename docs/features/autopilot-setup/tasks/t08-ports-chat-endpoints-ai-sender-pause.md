---
id: T8
title: "Expose the ai sender and pauseReason in the chat list and history endpoints"
layer: "ports"
deps: ["T1", "T2"]
blocks: ["T18"]
acs: ["AC-06", "AC-07", "AC-15", "AC-16", "AC-17"]
files_hint:
  - "apps/api/src/routes/conversations.ts"
  - "apps/api/test/unit/conversations-routes.test.ts"
owner: "Oleksii B"
estimate: "M"
context_budget: "M"   # 72 inlined lines
status: "done"
step: "COMMIT"
---

<!-- Self-contained task: work from what is inlined here. If a slice is insufficient, ambiguous,
or contradicts the code in front of you, open the named file for the full text and follow that.
Do not invent the missing part. Every inline is a snapshot from 2026-10-31; the source wins. -->

# T8 — Expose the ai sender and pauseReason in the chat list and history endpoints

## Place in the sequence

- **Blocked by:** T1 — Promote expand migrations 01–03: Autopilot columns, pause reason, chat-read indexes · T2 — Implement Autopilot availability, canBotSpeak and the sender/pause mappings
- **Blocks:** T18 — Promote contract migration 04: drop conversations.is_autopilot_enabled (release B)
- **Wave:** 3 — after its deepest prerequisite (wave 2).
- **Lane:** own lane.

## Why (user story)

> **As a** Seller
> **I want** bot-written messages to carry an AI label
> **So that** I always know what the bot said on my behalf and what I wrote myself
>
> — `spec.md §4, US-05, verbatim` · full text: [spec.md](../spec.md)

> **As a** Seller
> **I want** every Paused conversation to show a pause icon with its reason, with «needs a person» standing out
> **So that** I can see where the bot is silent and which Customers are waiting for a person, even while Autopilot is off
>
> — `spec.md §4, US-06, verbatim` · full text: [spec.md](../spec.md)

This task lets the dashboard tell bot-written messages and Paused conversations apart, only while Autopilot is available.

## Inlined context

> S->>D: read the Shop row (admission) and the Shop's conversations with their pause reason
> alt Autopilot available → conversations with their pause reason
> else not available → conversations without a pause reason
> …
> alt conversation not of this Shop → not found, nothing revealed
> else Autopilot available → messages with sender customer, seller or ai, plus the pause reason
> else not available → bot messages as Shop side without the ai sender, no pause reason
>
> — `sad.md §6, «Seller opens the chat list and a conversation», abridged` · full text: [sad.md](../sad.md)

> **Chosen:** Option 1. The enum value already exists (no migration), it gives one way to say «bot-written», and every «did the Seller reply» query excludes the bot without remembering an extra condition.
>
> — `adr/0008-mark-bot-messages-with-ai-agent-sender-type.md §Decision outcome, ADR-0008, abridged` · full text: [0008-mark-bot-messages-with-ai-agent-sender-type.md](../adr/0008-mark-bot-messages-with-ai-agent-sender-type.md)

> **Hard rule:** Every Autopilot change is refused when false; chat history and events then omit the `ai` sender and the pause reason (bot messages render on the Shop side without a label)
>
> — `sad.md §8, Availability gate row, abridged` · full text: [sad.md](../sad.md)

**Fallback:** insufficient or contradicted by the code → read the named file in full ([spec.md](../spec.md) · [sad.md](../sad.md) · [data-model.md](../data-model.md) · [openapi.yaml](../contracts/openapi.yaml) · [adr/](../adr/)) and follow it. Do not guess.

## Data delta

| Table | Column | Change |
|---|---|---|
| `conversations` | `pause_reason` | read (list via `conversations_seller_id_last_message_at_idx`, header by PK scoped by `seller_id`) |
| `conversations` | `is_autopilot_enabled` | **no longer read** |
| `messages` | `sender_type` | read (history via `messages_conversation_id_created_at_idx`) |
| `sellers` | `autopilot_admitted` | read (availability) |

— `data-model.md §Entities + §Indexes, abridged` · full text: [data-model.md](../data-model.md)

## API contract

- `GET /api/conversations` (`listConversations`) → `200 { data: ConversationListItem[] }` — `isAutopilotEnabled` **removed**; `pauseReason: seller | needs_person | null` present only while available (whether Autopilot is on or off), omitted otherwise · errors: `401` (`LegacyError`, unchanged).
- `GET /api/conversations/{id}/messages` (`listConversationMessages`) → `200 { data: ChatMessage[], pauseReason? }` — `sender: customer | seller | ai`; `ai` only while available, else `seller`; `pauseReason` only while available · errors: `401`, `404 «Діалог не знайдено»` for another Shop's conversation (`LegacyError`, unchanged).

— `contracts/openapi.yaml, operationId listConversations + listConversationMessages, abridged` · full text: [openapi.yaml](../contracts/openapi.yaml)

## Acceptance criteria

### AC-06 (US-01) — authorization

> **Given** a Seller of one Shop
> **When** that Seller tries to view or change the Autopilot settings of another Shop
> **Then** the system denies it and reveals nothing about the other Shop's settings or linked files
>
> — `spec.md §5, AC-06, verbatim` · full text: [spec.md](../spec.md)

### AC-07 (US-01) — authorization

> **Given** Autopilot has not been released yet (it is released together with roadmap step 2), or the Shop is not admitted to early access after that release
> **When** its Seller opens settings or the chat
> **Then** no Autopilot section, AI label or pause icon is shown and Autopilot cannot be turned on for that Shop; demo mode likewise shows none of them until Autopilot is opened to all Sellers. Before the release, this slice is verified on staging only
>
> — `spec.md §5, AC-07, verbatim` · full text: [spec.md](../spec.md)

### AC-15 (US-05) — happy path

> **Given** a conversation that contains messages recorded as bot-written (in this slice, seeded records)
> **When** the Seller opens the conversation, or such a message arrives while the conversation is open — and, once Autopilot is open to all Sellers, in demo mode too
> **Then** each bot-written message is shown on the Shop's side of the thread with the AI label, and messages the Seller wrote carry no AI label
>
> — `spec.md §5, AC-15, verbatim` · full text: [spec.md](../spec.md)

### AC-16 (US-06) — happy path

> **Given** a conversation paused with reason «seller» (in this slice, a seeded record)
> **When** the Seller looks at the chat list or opens that conversation, whether Autopilot is on or off
> **Then** the conversation shows the pause icon with the reason «seller» in both places
>
> — `spec.md §5, AC-16, verbatim` · full text: [spec.md](../spec.md)

### AC-17 (US-06) — happy path

> **Given** a conversation paused with reason «needs a person» (in this slice, a seeded record)
> **When** the Seller looks at the chat list or opens that conversation, whether Autopilot is on or off
> **Then** the conversation shows the pause icon with the reason «needs a person» in both places, and in the chat list it can be told apart from a «seller» pause at a glance; sorting and filtering by pause are not part of this slice
>
> — `spec.md §5, AC-17, verbatim` · full text: [spec.md](../spec.md)

## Checklist

- [ ] List: drop `isAutopilotEnabled: c.isAutopilotEnabled`; add `pauseReason: toPauseReason(c.pauseReason)` only when `isAutopilotAvailable` — `apps/api/src/routes/conversations.ts:87`.
- [ ] History: map each message with `toChatSender(senderType, available)`; add the conversation's `pauseReason` only when available; keep the existing 404 for another Shop's id.
- [ ] Extend the existing route tests: available vs not (stage `off`, non-admitted), `AI_AGENT` → `ai` / `seller`, both pause reasons, pauses shown while `autopilot_enabled` false, cross-Shop 404 — `apps/api/test/unit/conversations-routes.test.ts`.

## Edge cases

| Case | Behaviour |
|---|---|
| Not available | No `pauseReason` key at all; `AI_AGENT` shown as `seller` (AC-07) |
| Available, Autopilot off | `pauseReason` still present (AC-04, AC-16, AC-17) |
| Conversation of another Shop | `404`, nothing revealed (AC-06) |
| `SYSTEM` sender | `seller` (unchanged mapping) |

## Definition of Done

- [ ] Route tests prove `ai` / `pauseReason` appear only while available and are omitted otherwise (AC-07, AC-15, AC-16, AC-17)
- [ ] Cross-Shop history still returns 404 (AC-06)
- [ ] `isAutopilotEnabled` no longer appears in `routes/conversations.ts`
- [ ] every Hard Rule inlined above still holds
- [ ] lint + vet clean
