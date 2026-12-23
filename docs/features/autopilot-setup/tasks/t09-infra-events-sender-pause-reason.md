---
id: T9
title: "Carry sender ai and pauseReason in NEW_MESSAGE and CONVERSATION_UPDATED events"
layer: "infra"
deps: ["T2"]
blocks: ["T11"]
acs: ["AC-15", "AC-16", "AC-17"]
files_hint:
  - "apps/api/src/services/events.ts"
  - "apps/api/test/unit/events.test.ts"
owner: "Oleksii B"
estimate: "S"
context_budget: "M"   # 53 inlined lines
status: "done"
step: "COMMIT"
---

<!-- Self-contained task: work from what is inlined here. If a slice is insufficient, ambiguous,
or contradicts the code in front of you, open the named file for the full text and follow that.
Do not invent the missing part. Every inline is a snapshot from 2026-10-31; the source wins. -->

# T9 — Carry sender ai and pauseReason in NEW_MESSAGE and CONVERSATION_UPDATED events

## Place in the sequence

- **Blocked by:** T2 — Implement Autopilot availability, canBotSpeak and the sender/pause mappings
- **Blocks:** T11 — Add the owner's autopilot-admin script: admit, revoke and staging-only seed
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

This task makes a bot-written message or a pause reach an already open dashboard without a reload.

## Inlined context

> - **Change:** `data.message.sender` gains the value `ai`. Its schema is `MessageSender` in `openapi.yaml`, the same mapping as history: `messages.sender_type = AI_AGENT` → `ai` while Autopilot is available, otherwise `seller` (ADR-0008, AC-15).
>
> — `contracts/events.md §Event: NEW_MESSAGE, Change, verbatim` · full text: [events.md](../contracts/events.md)

> - **Change:** an optional `data.pauseReason` (`PauseReason` in `openapi.yaml`: `seller` | `needs_person` | `null`). It is sent whenever a write sets or clears `conversations.pause_reason`, and only while Autopilot is available (AC-16, AC-17). … a pause-only event may carry `pauseReason` alone.
> - **Absent vs null:** absent = «no change to the pause, or not available»; `null` = «resumed» (from step 3).
>
> — `contracts/events.md §Event: CONVERSATION_UPDATED, Change, abridged` · full text: [events.md](../contracts/events.md)

> The events keep the repo's existing envelope `{type, sellerId, data}` (`apps/api/src/services/events.ts:10-14`) and the existing type names.
>
> — `contracts/events.md §Deviation, envelope, verbatim` · full text: [events.md](../contracts/events.md)

> | Live update — AI label or pause icon appearing in an open dashboard | ≤ 2 s after the message or pause is recorded | e2e test on staging |
>
> — `spec.md §6, NFR live update, verbatim` · full text: [spec.md](../spec.md)

**Fallback:** insufficient or contradicted by the code → read the named file in full ([spec.md](../spec.md) · [sad.md](../sad.md) · [data-model.md](../data-model.md) · [openapi.yaml](../contracts/openapi.yaml) · [adr/](../adr/)) and follow it. Do not guess.

## Data delta

No DB changes.

## API contract

Internal HTTP — no API surface. Event payloads (`seller:events` → `/api/ws`):
- `NEW_MESSAGE.data.message.sender: customer | seller | ai`.
- `CONVERSATION_UPDATED.data.pauseReason?: seller | needs_person | null` — optional; existing optional fields unchanged.

— `contracts/events.md, NEW_MESSAGE + CONVERSATION_UPDATED, abridged` · full text: [events.md](../contracts/events.md)

## Acceptance criteria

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

- [ ] Extend the `SellerEvent` payload types: `sender` adds `'ai'`, `CONVERSATION_UPDATED` adds optional `pauseReason` — `apps/api/src/services/events.ts`.
- [ ] Add a small builder used by writers (seed script now, bot later) that applies `toChatSender` / omits `pauseReason` when not available.
- [ ] Unit test: available → `ai` / `pauseReason` present; not available → `seller` / key absent; `NEW_MESSAGE` published before `CONVERSATION_UPDATED` for one write — `apps/api/test/unit/events.test.ts`.

## Edge cases

| Case | Behaviour |
|---|---|
| Not available | `sender: seller`, `pauseReason` absent |
| Redis publish fails | Swallowed as today; dashboard recovers by 5 s polling (outside the ≤ 2 s target) |
| Event applied twice | Harmless — events carry state (`message.id`, absolute `pauseReason`) |

## Definition of Done

- [ ] Unit tests prove the event builder emits `ai` / `pauseReason` only while available (AC-15, AC-16, AC-17)
- [ ] Existing event consumers' types still compile
- [ ] every Hard Rule inlined above still holds
- [ ] lint + vet clean
