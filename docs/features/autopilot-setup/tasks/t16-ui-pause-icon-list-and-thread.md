---
id: T16
title: "Show the pause icon with its reason in the chat list (SCR-02) and thread header (SCR-03)"
layer: "ui"
deps: ["T15"]
blocks: ["T18"]
acs: ["AC-04", "AC-16", "AC-17"]
files_hint:
  - "apps/dashboard/src/types.ts"
  - "apps/dashboard/src/api/client.ts"
  - "apps/dashboard/src/components/chats/ChatsList.tsx"
  - "apps/dashboard/src/components/chats/ActiveChat.tsx"
  - "apps/dashboard/src/App.tsx"
  - "apps/dashboard/src/components/chats/__tests__/ChatsList.test.tsx"
  - "apps/dashboard/src/components/chats/__tests__/ActiveChat.test.tsx"
owner: "Oleksii B"
estimate: "M"
context_budget: "M"   # 44 inlined lines
status: "done"
step: "COMMIT"
---

<!-- Self-contained task: work from what is inlined here. If a slice is insufficient, ambiguous,
or contradicts the code in front of you, open the named file for the full text and follow that.
Do not invent the missing part. Every inline is a snapshot from 2026-10-31; the source wins. -->

# T16 — Show the pause icon with its reason in the chat list (SCR-02) and thread header (SCR-03)

## Place in the sequence

- **Blocked by:** T15 — Show the AI label on bot-written messages in the conversation thread (SCR-03)
- **Blocks:** T18 — Promote contract migration 04: drop conversations.is_autopilot_enabled (release B)
- **Wave:** 3 — after its deepest prerequisite (wave 2).
- **Lane:** shares files with T12 (`apps/dashboard/src/api/client.ts`, `apps/dashboard/src/types.ts`); T15 (`apps/dashboard/src/App.tsx`, `apps/dashboard/src/api/client.ts`, `apps/dashboard/src/components/chats/ActiveChat.tsx`, `apps/dashboard/src/components/chats/__tests__/ActiveChat.test.tsx`, `apps/dashboard/src/types.ts`) — serialized, not parallel.

## Why (user story)

> **As a** Seller
> **I want** every Paused conversation to show a pause icon with its reason, with «needs a person» standing out
> **So that** I can see where the bot is silent and which Customers are waiting for a person, even while Autopilot is off
>
> — `spec.md §4, US-06, verbatim` · full text: [spec.md](../spec.md)

This task shows every Paused conversation with its reason in both places, «needs a person» distinct at a glance, whether Autopilot is on or off.

## Inlined context

> | SCR-02 | Chat list | See every conversation, including which ones are paused and why | Chats tab | SCR-03 by selecting a conversation |
>
> — `ux-flows.md §Screen inventory, SCR-02, verbatim` · full text: [ux-flows.md](../ux-flows.md)

> States built here: no pause icon (C) · pause icon: seller (D, F) · pause icon: needs a person, told apart at a glance (E, G) · same icons while Autopilot is off (H).
>
> — `ux-flows.md §Flows, Flow US-06 nodes, abridged` · full text: [ux-flows.md](../ux-flows.md)

> **Hard rule:** `04` ships in the deploy after the code stops referencing the column (`meta-worker.ts:186`, `routes/conversations.ts:87`, `apps/dashboard/src/types.ts:29`, `client.ts:144,155,166`, `ActiveChat.test.tsx:17`).
>
> — `_audit/data-model-2026-10-31.md §Convention deviations, 1 expand/contract, abridged` · full text: [data-model-2026-10-31.md](../_audit/data-model-2026-10-31.md)

Reuse: the Tailwind card pattern of the Checkbox card (`SettingsView.tsx:1139`), `Toast.tsx`, `Icons.tsx`; no component library, no router, no store. `docs/design-system.md` does not exist yet, so there is no inventory beyond these.

— `sad.md §2, Conventions, abridged` · full text: [sad.md](../sad.md)

**Fallback:** insufficient or contradicted by the code → read the named file in full ([spec.md](../spec.md) · [sad.md](../sad.md) · [data-model.md](../data-model.md) · [openapi.yaml](../contracts/openapi.yaml) · [adr/](../adr/)) and follow it. Do not guess.

## Data delta

No DB changes.

## API contract

Reads `pauseReason: seller | needs_person | null` (absent when not available) from `GET /api/conversations` items and `GET /api/conversations/{id}/messages`, and `CONVERSATION_UPDATED.data.pauseReason` (absent = no change; `null` = resumed).

— `contracts/openapi.yaml, PauseReason + contracts/events.md CONVERSATION_UPDATED, abridged` · full text: [openapi.yaml](../contracts/openapi.yaml)

## Acceptance criteria

### AC-04 (US-01) — domain invariant

> **Given** a Shop with three Paused conversations
> **When** the Seller turns Autopilot off and later on again
> **Then** those three conversations stay paused with the same pause reasons and every other conversation is active — the invariant «switching Autopilot never clears a pause»
>
> — `spec.md §5, AC-04, verbatim` · full text: [spec.md](../spec.md)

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

- [ ] Replace `Conversation.isAutopilotEnabled` with `pauseReason?: 'seller' | 'needs_person' | null` — `apps/dashboard/src/types.ts:29`.
- [ ] Remove `isAutopilotEnabled` from the demo mocks; add one `seller` and one `needs_person` pause only behind `isAutopilotDemoEnabled()` — `apps/dashboard/src/api/client.ts:144,155,166`.
- [ ] Pause icon with reason in each list row, «needs a person» visually distinct — `apps/dashboard/src/components/chats/ChatsList.tsx`.
- [ ] Pause icon with reason in the thread header — `apps/dashboard/src/components/chats/ActiveChat.tsx`.
- [ ] `CONVERSATION_UPDATED` handler applies `pauseReason` only when the key is present — `apps/dashboard/src/App.tsx`.
- [ ] Fix the `isAutopilotEnabled` fixture in `ActiveChat.test.tsx:17`; add `ChatsList.test.tsx` for both reasons and no-pause.

## Edge cases

| Case | Behaviour |
|---|---|
| `pauseReason` key absent | No icon, and a live event without the key keeps the current icon |
| `pauseReason: null` in an event | Icon removed (resume, from step 3) |
| Autopilot off | Same icons (AC-04) |

## Definition of Done

- [ ] Component tests prove both reasons in list and header, «needs a person» distinct, no icon when not paused (AC-16, AC-17)
- [ ] `grep -r isAutopilotEnabled apps/dashboard/src` returns nothing
- [ ] every Hard Rule inlined above still holds
- [ ] lint + vet clean
