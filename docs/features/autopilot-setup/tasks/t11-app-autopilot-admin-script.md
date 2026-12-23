---
id: T11
title: "Add the owner's autopilot-admin script: admit, revoke and staging-only seed"
layer: "app"
deps: ["T1", "T9"]
blocks: []
acs: ["AC-15", "AC-16", "AC-17"]
files_hint:
  - "apps/api/scripts/autopilot-admin.ts"
  - "apps/api/package.json"
  - "apps/api/test/unit/autopilot-admin.test.ts"
owner: "Oleksii B"
estimate: "M"
context_budget: "M"   # 62 inlined lines
status: "done"
step: "COMMIT"
---

<!-- Self-contained task: work from what is inlined here. If a slice is insufficient, ambiguous,
or contradicts the code in front of you, open the named file for the full text and follow that.
Do not invent the missing part. Every inline is a snapshot from 2026-10-31; the source wins. -->

# T11 — Add the owner's autopilot-admin script: admit, revoke and staging-only seed

## Place in the sequence

- **Blocked by:** T1 — Promote expand migrations 01–03: Autopilot columns, pause reason, chat-read indexes · T9 — Carry sender ai and pauseReason in NEW_MESSAGE and CONVERSATION_UPDATED events
- **Blocks:** nothing
- **Wave:** 4 — after its deepest prerequisite (wave 3).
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

This task gives the owner the only way to admit Shops in early access and puts the seeded bot-written messages and pauses on staging that this slice's chat ACs are verified with.

## Inlined context

> O->>C: admit a Shop by its id
> alt Shop not found → no such Shop, nothing changed
> else found → set the Shop's admission flag
> opt revoke a Shop → clear the admission flag, switch and links kept
> opt seed records for the Shop
>   alt environment is not staging → refused, seeding runs on staging only
>   else staging → insert messages with sender ai, and conversations paused with reason seller and needs a person
>     publish new message and conversation updated events for the Shop
>
> — `sad.md §6, «Owner admits a Shop and seeds staging», abridged` · full text: [sad.md](../sad.md)

> Staging seed data (AC-15..AC-17) comes from `apps/api/scripts/autopilot-admin.ts`, not from migrations. It uses the same `example.test` / `Test User` rule.
>
> — `data-model.md §Test fixtures, staging seed, verbatim` · full text: [data-model.md](../data-model.md)

> Seeded messages use the existing `msg_` prefix
>
> — `sad.md §8, ID strategy row, verbatim` · full text: [sad.md](../sad.md)

> **Hard rule:** Before the release, this slice is verified on staging only
>
> — `spec.md §5, AC-07, verbatim` · full text: [spec.md](../spec.md)

**Gap (not fixed upstream):** how the script tells staging from production is not named in `sad.md` (`NODE_ENV` has only `development | production | test`). Ask the owner before choosing the signal; do not invent one silently.

**Fallback:** insufficient or contradicted by the code → read the named file in full ([spec.md](../spec.md) · [sad.md](../sad.md) · [data-model.md](../data-model.md) · [openapi.yaml](../contracts/openapi.yaml) · [adr/](../adr/)) and follow it. Do not guess.

## Data delta

| Table | Column | Change |
|---|---|---|
| `sellers` | `autopilot_admitted` | written (admit / revoke); switch and links untouched on revoke |
| `messages` | `sender_type = AI_AGENT` | inserted (seed, staging only) |
| `conversations` | `pause_reason`, `paused_at` | written together (seed, staging only) |

— `data-model.md §Entities, abridged` · full text: [data-model.md](../data-model.md)

## API contract

Internal — no API surface (Coolify-shell script). Publishes `NEW_MESSAGE` / `CONVERSATION_UPDATED` through the T9 builder.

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

- [ ] Write the CLI with `admit <sellerId>`, `revoke <sellerId>`, `seed <sellerId>` — `apps/api/scripts/autopilot-admin.ts`.
- [ ] `seed`: refuse outside staging; insert one `AI_AGENT` message + one `SELLER` message, one conversation paused `SELLER` and one `NEEDS_PERSON` (with `paused_at`); publish events via `broadcastSellerEvent`.
- [ ] Add a `autopilot:admin` package script — `apps/api/package.json`.
- [ ] Unit tests for unknown Shop, admit, revoke (switch/links kept), seed refused outside staging — `apps/api/test/unit/autopilot-admin.test.ts`.

## Edge cases

| Case | Behaviour |
|---|---|
| Unknown Shop id | «no such Shop», nothing changed |
| Revoke | Admission cleared; switch and links kept; Autopilot hidden and `canBotSpeak` false |
| `seed` on production | Refused, nothing written |
| `seed` run twice | Inserts with `.onConflictDoNothing()` on fixed ids — idempotent |

## Definition of Done

- [ ] Script tests pass for admit, revoke and the staging-only seed refusal
- [ ] On staging, a seeded `AI_AGENT` message and both pause reasons appear in the API responses of T8 (AC-15, AC-16, AC-17)
- [ ] every Hard Rule inlined above still holds
- [ ] lint + vet clean
