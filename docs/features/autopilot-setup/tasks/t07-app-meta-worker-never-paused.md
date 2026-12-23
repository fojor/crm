---
id: T7
title: "Stop the meta-worker writing is_autopilot_enabled; new conversations start not paused"
layer: "app"
deps: ["T1"]
blocks: ["T18"]
acs: ["AC-03"]
files_hint:
  - "apps/api/src/queues/meta-worker.ts"
  - "apps/api/test/unit/meta-worker.test.ts"
owner: "Oleksii B"
estimate: "S"
context_budget: "S"   # 40 inlined lines
status: "done"
step: "COMMIT"
---

<!-- Self-contained task: work from what is inlined here. If a slice is insufficient, ambiguous,
or contradicts the code in front of you, open the named file for the full text and follow that.
Do not invent the missing part. Every inline is a snapshot from 2026-10-31; the source wins. -->

# T7 — Stop the meta-worker writing is_autopilot_enabled; new conversations start not paused

## Place in the sequence

- **Blocked by:** T1 — Promote expand migrations 01–03: Autopilot columns, pause reason, chat-read indexes
- **Blocks:** T18 — Promote contract migration 04: drop conversations.is_autopilot_enabled (release B)
- **Wave:** 2 — after its deepest prerequisite (wave 1).
- **Lane:** own lane.

## Why (user story)

> **As a** Seller
> **I want** to turn Autopilot on and off for my Shop
> **So that** the bot may answer Customers when I am not there, and stops when I say so
>
> — `spec.md §4, US-01, verbatim` · full text: [spec.md](../spec.md)

This task makes every new or existing conversation active for the bot by default, with no Seller action and no pause ever written on the message path.

## Inlined context

> alt no conversation yet → create the conversation with no pause reason
>   persists conversation (Shop, Customer) with pause reason empty
> else existing conversation → update last message and unread count, pause reason untouched
>   persists conversation last message, the pause reason is never written here
>
> — `sad.md §6, «Customer message creates or updates a conversation, never paused» steps 6–9, abridged` · full text: [sad.md](../sad.md)

> `queues/meta-worker.ts` ～ stops writing is_autopilot_enabled; new conversations are not paused (ADR-0003)
>
> — `sad.md §5, Internal decomposition, verbatim` · full text: [sad.md](../sad.md)

> **Hard rule:** During a Coolify redeploy the old `api` container keeps running while the new one migrates, and the old meta-worker inserts `is_autopilot_enabled` explicitly (`meta-worker.ts:186`).
>
> — `data-model.md §Migrations (staged), expand/contract, verbatim` · full text: [data-model.md](../data-model.md)

> `meta-worker.ts:166-212` updates the conversation (unread count +1) before checking the message id, so a redelivery double-counts. … Decide in `tasks` whether to reorder while the worker is touched for ADR-0003.
>
> — `sad.md §6, Flagged by sequences, abridged` · full text: [sad.md](../sad.md)

**Decision (tasks, 2026-10-31):** the reorder is **not** in this task — no AC needs it and the task stays surgical. It is listed as a follow-up in `_epic.md` §Risks.

**Fallback:** insufficient or contradicted by the code → read the named file in full ([spec.md](../spec.md) · [sad.md](../sad.md) · [data-model.md](../data-model.md) · [openapi.yaml](../contracts/openapi.yaml) · [adr/](../adr/)) and follow it. Do not guess.

## Data delta

| Table | Column | Change |
|---|---|---|
| `conversations` | `is_autopilot_enabled` | no longer written (DB default applies until T18 drops it) |
| `conversations` | `pause_reason`, `paused_at` | **never written** by the worker |

— `data-model.md §Entities, conversations, abridged` · full text: [data-model.md](../data-model.md)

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

- [ ] Remove `isAutopilotEnabled: false` from the conversation insert; do not set `pauseReason` / `pausedAt` on insert or update — `apps/api/src/queues/meta-worker.ts:186`.
- [ ] Worker test: a first Customer message creates a conversation with `pauseReason` null; a message into a conversation paused `SELLER` leaves the pause untouched — `apps/api/test/unit/meta-worker.test.ts` (follow the `order-worker.test.ts` setup).

## Edge cases

| Case | Behaviour |
|---|---|
| Message into an already paused conversation | Pause reason and `paused_at` unchanged |
| Duplicate delivery of the same platform message id | Unchanged behaviour (reorder deferred — see Inlined context) |
| Old container still running during redeploy | Fine: the column still exists with its default until T18 |

## Definition of Done

- [ ] Worker test proves a new conversation has `pauseReason` null and an existing pause is never overwritten (AC-03)
- [ ] `grep isAutopilotEnabled apps/api/src/queues` returns nothing
- [ ] every Hard Rule inlined above still holds
- [ ] lint + vet clean
