---
id: T18
title: "Promote contract migration 04: drop conversations.is_autopilot_enabled (release B)"
layer: "migration"
deps: ["T7", "T8", "T16"]
blocks: []
acs: ["AC-03"]
files_hint:
  - "docs/features/autopilot-setup/migrations/04_drop_is_autopilot_enabled_from_conversations.up.sql"
  - "docs/features/autopilot-setup/migrations/04_drop_is_autopilot_enabled_from_conversations.down.sql"
  - "packages/db/src/schema.ts"
  - "packages/db/drizzle/"
owner: "Oleksii B"
estimate: "S"
context_budget: "S"   # 33 inlined lines
status: "blocked"
step: "release B — promote only after release A (T1–T17) is deployed"
---

<!-- Self-contained task: work from what is inlined here. If a slice is insufficient, ambiguous,
or contradicts the code in front of you, open the named file for the full text and follow that.
Do not invent the missing part. Every inline is a snapshot from 2026-10-31; the source wins. -->

# T18 — Promote contract migration 04: drop conversations.is_autopilot_enabled (release B)

## Place in the sequence

- **Blocked by:** T7 — Stop the meta-worker writing is_autopilot_enabled; new conversations start not paused · T8 — Expose the ai sender and pauseReason in the chat list and history endpoints · T16 — Show the pause icon with its reason in the chat list (SCR-02) and thread header (SCR-03)
- **Blocks:** nothing
- **Wave:** 4 — after its deepest prerequisite (wave 3).
- **Lane:** shares files with T1 (`packages/db/drizzle/`, `packages/db/src/schema.ts`) — serialized, not parallel.
- `layer: migration` — always serialized by `implement` in migration order.

## Why (user story)

> **As a** Seller
> **I want** to turn Autopilot on and off for my Shop
> **So that** the bot may answer Customers when I am not there, and stops when I say so
>
> — `spec.md §4, US-01, verbatim` · full text: [spec.md](../spec.md)

This task removes the misleading per-conversation boolean, so nobody reads it as a pause again.

## Inlined context

> Release B: remove `isAutopilotEnabled` from `schema.ts` and generate again. That file equals staged `04`.
>
> — `_audit/data-model-2026-10-31.md §Promote-time convention hint, release B, verbatim` · full text: [data-model-2026-10-31.md](../_audit/data-model-2026-10-31.md)

> **Hard rule:** Promote only in the deploy AFTER the one that stopped every read and write of is_autopilot_enabled
> (meta-worker.ts:186, routes/conversations.ts:87, dashboard types and demo mocks); the old container
> keeps inserting it during a redeploy.
>
> — `migrations/04_drop_is_autopilot_enabled_from_conversations.up.sql §header, contract comment, verbatim` · full text: [04_drop_is_autopilot_enabled_from_conversations.up.sql](../migrations/04_drop_is_autopilot_enabled_from_conversations.up.sql)

**Why `status: blocked`:** the owner split this drop off as release B (2026-10-31). Running it in the same deploy as T1–T17 would break the old container's inserts during the Coolify redeploy. Unblock it (set `status: todo`) once release A is deployed and running.

**Fallback:** insufficient or contradicted by the code → read the named file in full ([spec.md](../spec.md) · [sad.md](../sad.md) · [data-model.md](../data-model.md) · [openapi.yaml](../contracts/openapi.yaml) · [adr/](../adr/)) and follow it. Do not guess.

## Data delta

| Table | Column | Type | Constraints | Change |
|---|---|---|---|---|
| `conversations` | `is_autopilot_enabled` | boolean | NOT NULL DEFAULT false | **dropped** — values not carried over as pauses (AC-03) |

— `data-model.md §Entities, conversations, abridged` · full text: [data-model.md](../data-model.md)

Staged pair: `migrations/04_drop_is_autopilot_enabled_from_conversations.{up,down}.sql` (down re-adds the column with `DEFAULT false`, equal to its pre-feature value).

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

- [ ] Confirm release A is deployed and `grep -rn isAutopilotEnabled apps packages/db/src` shows only `schema.ts`.
- [ ] Remove `isAutopilotEnabled` from `conversations` — `packages/db/src/schema.ts:71`; run `pnpm db:generate`; confirm the file equals staged `04` — `packages/db/drizzle/`.
- [ ] Migration test: apply, assert the column is gone and `pause_reason` values unchanged; run the staged down, assert the column is back with `false`.

## Edge cases

| Case | Behaviour |
|---|---|
| Promoted in the same deploy as release A | Forbidden — old container inserts fail during the redeploy |
| Rollback | Column restored with `false` on every row (its pre-feature value) |

## Definition of Done

- [ ] Generated migration equals staged `04`, applies and reverts cleanly
- [ ] No code references `isAutopilotEnabled`; `check-types` green across api and dashboard
- [ ] every Hard Rule inlined above still holds
- [ ] lint + vet clean
