---
id: T15
title: "Show the AI label on bot-written messages in the conversation thread (SCR-03)"
layer: "ui"
deps: ["T12"]
blocks: ["T16"]
acs: ["AC-15"]
files_hint:
  - "apps/dashboard/src/types.ts"
  - "apps/dashboard/src/components/chats/ActiveChat.tsx"
  - "apps/dashboard/src/App.tsx"
  - "apps/dashboard/src/api/client.ts"
  - "apps/dashboard/src/components/chats/__tests__/ActiveChat.test.tsx"
owner: "Oleksii B"
estimate: "S"
context_budget: "S"   # 33 inlined lines
status: "done"
step: "COMMIT"
---

<!-- Self-contained task: work from what is inlined here. If a slice is insufficient, ambiguous,
or contradicts the code in front of you, open the named file for the full text and follow that.
Do not invent the missing part. Every inline is a snapshot from 2026-10-31; the source wins. -->

# T15 — Show the AI label on bot-written messages in the conversation thread (SCR-03)

## Place in the sequence

- **Blocked by:** T12 — Add the Autopilot card calls, types and demo branches to the dashboard client
- **Blocks:** T16 — Show the pause icon with its reason in the chat list (SCR-02) and thread header (SCR-03)
- **Wave:** 2 — after its deepest prerequisite (wave 1).
- **Lane:** shares files with T12 (`apps/dashboard/src/api/client.ts`, `apps/dashboard/src/types.ts`); T16 (`apps/dashboard/src/App.tsx`, `apps/dashboard/src/api/client.ts`, `apps/dashboard/src/components/chats/ActiveChat.tsx`, `apps/dashboard/src/components/chats/__tests__/ActiveChat.test.tsx`, `apps/dashboard/src/types.ts`) — serialized, not parallel.

## Why (user story)

> **As a** Seller
> **I want** bot-written messages to carry an AI label
> **So that** I always know what the bot said on my behalf and what I wrote myself
>
> — `spec.md §4, US-05, verbatim` · full text: [spec.md](../spec.md)

This task puts the AI label on every bot-written message, on load and on live arrival.

## Inlined context

> | SCR-03 | Conversation thread | Read a conversation, with bot-written messages labelled and the pause state shown | Selecting a conversation in SCR-02 | Back to SCR-02 (mobile) or selecting another conversation (desktop) |
>
> — `ux-flows.md §Screen inventory, SCR-03, verbatim` · full text: [ux-flows.md](../ux-flows.md)

> `components/chats/ActiveChat.tsx` ～ AI label on `ai` messages (Shop side); pause icon in the thread header
> `types.ts` ～ Message.sender adds 'ai'; Conversation.pauseReason replaces isAutopilotEnabled
>
> — `sad.md §5, Internal decomposition, verbatim` · full text: [sad.md](../sad.md)

> Every new dashboard call has a demo branch in `client.ts`; Autopilot UI appears in demo only behind the dashboard demo flag (stage `all`)
>
> — `sad.md §8, Demo mode row, verbatim` · full text: [sad.md](../sad.md)

Reuse: the Tailwind card pattern of the Checkbox card (`SettingsView.tsx:1139`), `Toast.tsx`, `Icons.tsx`; no component library, no router, no store. `docs/design-system.md` does not exist yet, so there is no inventory beyond these.

— `sad.md §2, Conventions, abridged` · full text: [sad.md](../sad.md)

**Fallback:** insufficient or contradicted by the code → read the named file in full ([spec.md](../spec.md) · [sad.md](../sad.md) · [data-model.md](../data-model.md) · [openapi.yaml](../contracts/openapi.yaml) · [adr/](../adr/)) and follow it. Do not guess.

## Data delta

No DB changes.

## API contract

Reads `ChatMessage.sender: customer | seller | ai` from `GET /api/conversations/{id}/messages` and `NEW_MESSAGE.data.message.sender` from the WebSocket.

— `contracts/openapi.yaml, MessageSender + contracts/events.md NEW_MESSAGE, abridged` · full text: [openapi.yaml](../contracts/openapi.yaml)

## Acceptance criteria

### AC-15 (US-05) — happy path

> **Given** a conversation that contains messages recorded as bot-written (in this slice, seeded records)
> **When** the Seller opens the conversation, or such a message arrives while the conversation is open — and, once Autopilot is open to all Sellers, in demo mode too
> **Then** each bot-written message is shown on the Shop's side of the thread with the AI label, and messages the Seller wrote carry no AI label
>
> — `spec.md §5, AC-15, verbatim` · full text: [spec.md](../spec.md)

## Checklist

- [ ] `Message.sender` adds `'ai'` — `apps/dashboard/src/types.ts`.
- [ ] Render `ai` messages on the Shop side with an AI label pill; `seller` messages without it — `apps/dashboard/src/components/chats/ActiveChat.tsx`.
- [ ] WebSocket `NEW_MESSAGE` handler keeps `sender: 'ai'` — `apps/dashboard/src/App.tsx`.
- [ ] Demo: one `ai` message in a mock thread only when `isAutopilotDemoEnabled()` — `apps/dashboard/src/api/client.ts`.
- [ ] Tests: label on `ai`, none on `seller`, label on a live-arrived `ai` message — `.../chats/__tests__/ActiveChat.test.tsx`.

## Edge cases

| Case | Behaviour |
|---|---|
| Not available (server sends `seller`) | No label — nothing to do client-side (AC-07) |
| Demo, flag off | No `ai` message in mocks |

## Definition of Done

- [ ] Component tests prove the AI label on `ai` messages only, on load and on live arrival (AC-15)
- [ ] every Hard Rule inlined above still holds
- [ ] lint + vet clean
