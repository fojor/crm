---
id: T2
title: "Implement Autopilot availability, canBotSpeak and the sender/pause mappings"
layer: "domain"
deps: ["T1"]
blocks: ["T5", "T8", "T9", "T17"]
acs: ["AC-01", "AC-02", "AC-03", "AC-04", "AC-05b", "AC-07"]
files_hint:
  - "apps/api/src/services/autopilot.ts"
  - "apps/api/src/config/env.ts"
  - "apps/api/test/unit/autopilot-service.test.ts"
owner: "Oleksii B"
estimate: "M"
context_budget: "M"   # 84 inlined lines
status: "done"
step: "COMMIT"
---

<!-- Self-contained task: work from what is inlined here. If a slice is insufficient, ambiguous,
or contradicts the code in front of you, open the named file for the full text and follow that.
Do not invent the missing part. Every inline is a snapshot from 2026-10-31; the source wins. -->

# T2 — Implement Autopilot availability, canBotSpeak and the sender/pause mappings

## Place in the sequence

- **Blocked by:** T1 — Promote expand migrations 01–03: Autopilot columns, pause reason, chat-read indexes
- **Blocks:** T5 — Add GET /api/seller/autopilot and PUT /api/seller/autopilot/enabled · T8 — Expose the ai sender and pauseReason in the chat list and history endpoints · T9 — Carry sender ai and pauseReason in NEW_MESSAGE and CONVERSATION_UPDATED events · T17 — Prove the bot-may-speak accuracy over N conversations (integration)
- **Wave:** 2 — after its deepest prerequisite (wave 1).
- **Lane:** own lane.

## Why (user story)

> **As a** Seller
> **I want** to turn Autopilot on and off for my Shop
> **So that** the bot may answer Customers when I am not there, and stops when I say so
>
> — `spec.md §4, US-01, verbatim` · full text: [spec.md](../spec.md)

This task fixes the one rule for where the bot may speak, so «on», «off», pauses and a disconnected Instagram all take effect without writing any conversation row.

## Inlined context

> `canBotSpeak(shop, conversation)` = Autopilot available (rollout stage + admission) ∧ Autopilot on ∧ Instagram connected ∧ conversation not paused, read from the current rows on every decision; nothing «active» is stored
>
> — `sad.md §4, strategic choice 1, abridged` · full text: [sad.md](../sad.md)

> **Chosen:** Option 1. «Off» takes effect at the commit of one Shop row, so the 0-of-N target holds by construction; new conversations are active because «not paused» is the default; neither switching nor reconnecting touches conversation rows, so AC-04 and AC-05b need no extra logic.
>
> — `adr/0002-evaluate-bot-may-speak-rule-at-decision-time.md §Decision outcome, ADR-0002, abridged` · full text: [0002-evaluate-bot-may-speak-rule-at-decision-time.md](../adr/0002-evaluate-bot-may-speak-rule-at-decision-time.md)

> **Chosen:** Option 1. The API computes one `available` value — stage `all`, or stage `early_access` and the Shop admitted — returns it with the Autopilot settings, refuses every Autopilot change when it is false, and leaves AI labels and pause markers out of chat payloads
>
> — `adr/0005-gate-autopilot-by-rollout-stage-and-shop-admission.md §Decision outcome, ADR-0005, abridged` · full text: [0005-gate-autopilot-by-rollout-stage-and-shop-admission.md](../adr/0005-gate-autopilot-by-rollout-stage-and-shop-admission.md)

> alt Autopilot not available → no, not available
> else Autopilot off → no, Autopilot off
> else Instagram disconnected → no, Instagram disconnected
> else conversation paused with reason seller or needs a person → no, paused with its reason
> else → yes
> Postcondition: nothing is written and nothing active is stored
>
> — `sad.md §6, «The bot-may-speak decision» steps 6–10, abridged` · full text: [sad.md](../sad.md)

> `messages.sender_type`: `CUSTOMER` → `customer`; `AI_AGENT` → `ai` while Autopilot is available, otherwise `seller`; `SELLER` and `SYSTEM` → `seller` (ADR-0008)
>
> — `contracts/openapi.yaml components.schemas, MessageSender, verbatim` · full text: [openapi.yaml](../contracts/openapi.yaml)

> `conversations.pause_reason`: `SELLER` → `seller`, `NEEDS_PERSON` → `needs_person`, NULL → null (not paused; ADR-0003)
>
> — `contracts/openapi.yaml components.schemas, PauseReason, verbatim` · full text: [openapi.yaml](../contracts/openapi.yaml)

> `AUTOPILOT_ROLLOUT` (`off` \| `early_access` \| `all`) — Coolify env of `api` — staging `early_access`, production (until step 2) `off`. Changing the stage is an `api` restart in Coolify; it is also the kill switch (ADR-0005).
>
> — `sad.md §7, Configuration per environment, abridged` · full text: [sad.md](../sad.md)

> **Hard rule:** «Instagram connected» is the existing `ig_access_token IS NOT NULL`, which the deauthorize webhook clears (`routes/webhooks.ts:247`). No new column.
>
> — `data-model.md §Entities, sellers, verbatim` · full text: [data-model.md](../data-model.md)

**Fallback:** insufficient or contradicted by the code → read the named file in full ([spec.md](../spec.md) · [sad.md](../sad.md) · [data-model.md](../data-model.md) · [openapi.yaml](../contracts/openapi.yaml) · [adr/](../adr/)) and follow it. Do not guess.

## Data delta

| Table | Column | Change |
|---|---|---|
| `sellers` | `autopilot_enabled`, `autopilot_admitted`, `ig_access_token` | read-only (by PK) |
| `conversations` | `pause_reason` | read-only (by PK, scoped by `seller_id`) |
| `messages` | `sender_type` | read-only (mapping only) |

— `data-model.md §Entities, sellers / conversations / messages, abridged` · full text: [data-model.md](../data-model.md)

## API contract

Internal — no API surface. (Exports consumed by T5, T8, T9, T17: `isAutopilotAvailable`, `canBotSpeak`, `canBotSpeakFor(db, sellerId, conversationId)`, `toChatSender`, `toPauseReason`.)

## Acceptance criteria

### AC-01 (US-01) — happy path

> **Given** a Seller whose Shop has its Instagram account connected and Autopilot off
> **When** the Seller turns Autopilot on
> **Then** the system records Autopilot as on for the Shop, settings show it as on, and the bot is allowed to speak in every conversation that is not paused
>
> — `spec.md §5, AC-01, verbatim` · full text: [spec.md](../spec.md)

### AC-02 (US-01) — happy path

> **Given** a Seller whose Shop has Autopilot on
> **When** the Seller turns Autopilot off
> **Then** the system records Autopilot as off, settings show it as off, and the bot is allowed to speak in no conversation
>
> — `spec.md §5, AC-02, verbatim` · full text: [spec.md](../spec.md)

### AC-03 (US-01) — domain invariant

> **Given** a Shop with Autopilot on
> **When** a Customer starts a new conversation, or writes in an existing conversation that was never paused
> **Then** that conversation counts as active for the bot without any action from the Seller — the invariant «a conversation is active unless paused». Every conversation that exists when this slice is released starts as not paused; today's per-conversation «bot off» value is not carried over as a pause
>
> — `spec.md §5, AC-03, verbatim` · full text: [spec.md](../spec.md)

### AC-04 (US-01) — domain invariant

> **Given** a Shop with three Paused conversations
> **When** the Seller turns Autopilot off and later on again
> **Then** those three conversations stay paused with the same pause reasons and every other conversation is active — the invariant «switching Autopilot never clears a pause»
>
> — `spec.md §5, AC-04, verbatim` · full text: [spec.md](../spec.md)

### AC-05b (US-01) — cross-context

> **Given** a Shop with Autopilot on
> **When** its Instagram account gets disconnected
> **Then** Autopilot stays on, the bot is allowed to speak in no conversation while the account is disconnected, settings warn the Seller that Instagram is disconnected and the bot is silent, and once the account is reconnected the bot is allowed to speak again without the Seller turning Autopilot back on
>
> — `spec.md §5, AC-05b, verbatim` · full text: [spec.md](../spec.md)

### AC-07 (US-01) — authorization

> **Given** Autopilot has not been released yet (it is released together with roadmap step 2), or the Shop is not admitted to early access after that release
> **When** its Seller opens settings or the chat
> **Then** no Autopilot section, AI label or pause icon is shown and Autopilot cannot be turned on for that Shop; demo mode likewise shows none of them until Autopilot is opened to all Sellers. Before the release, this slice is verified on staging only
>
> — `spec.md §5, AC-07, verbatim` · full text: [spec.md](../spec.md)

## Checklist

- [ ] Add `AUTOPILOT_ROLLOUT: z.enum(['off','early_access','all']).default('off')` — `apps/api/src/config/env.ts`.
- [ ] Write pure `isAutopilotAvailable(stage, admitted)` and `canBotSpeak({ stage, shop, conversation })` returning `{ allowed, reason }` with reasons in the §6 order — `apps/api/src/services/autopilot.ts`.
- [ ] Write `canBotSpeakFor(db, sellerId, conversationId)`: one PK read of the Shop row and one of the conversation scoped by `seller_id`; writes nothing — same file.
- [ ] Write `toChatSender(senderType, available)` and `toPauseReason(dbValue)` per the mappings above — same file.
- [ ] Unit tests over the truth table (stage × admitted × enabled × token × pauseReason) and the two mappings — `apps/api/test/unit/autopilot-service.test.ts`.

## Edge cases

| Case | Behaviour |
|---|---|
| Stage `off`, Shop admitted and enabled | Not available → `canBotSpeak` false, reason `not_available` |
| Stage `early_access`, Shop not admitted | Not available (AC-07) |
| Stage `all`, Shop not admitted | Available |
| Autopilot on, `ig_access_token` NULL | False, reason `instagram_disconnected`; token restored → true with no write to the switch (AC-05b) |
| Conversation id of another Shop | `canBotSpeakFor` finds no row (scoped by `seller_id`) → false |
| `AI_AGENT` while not available | `toChatSender` → `seller` (Shop side, no label) |

## Definition of Done

- [ ] Truth-table unit tests for `isAutopilotAvailable` / `canBotSpeak` pass for AC-01, AC-02, AC-04, AC-05b, AC-07
- [ ] A never-paused conversation is active by default (AC-03) in the unit test
- [ ] `toChatSender` / `toPauseReason` tests cover every enum value
- [ ] every Hard Rule inlined above still holds
- [ ] lint + vet clean
