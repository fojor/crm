---
status: Accepted
owner: "Oleksii B"
reviewers: ["Tech Lead"]
updated_at: "2026-10-31"
feature_size: "M"
ticket: "roadmap step 1 — autopilot-setup"
---

# 0003 — Record a pause as a nullable reason on the conversation

- **Status:** Accepted
- **Date:** 2026-10-31
- **Deciders:** Oleksii B (owner), design session

## Context

`conversations.is_autopilot_enabled BOOLEAN DEFAULT false` exists today and every new conversation is created with it false (`apps/api/src/queues/meta-worker.ts:186`). Read as «paused», it would silence the bot everywhere; AC-03 says it is not carried over as a pause. A Paused conversation has exactly one reason — «seller» or «needs a person» (CONTEXT.md) — and this slice owns how the pause is recorded; steps 2 and 3 only start setting it.

## Decision drivers

- AC-03: every conversation existing at release starts as not paused.
- AC-04, AC-16, AC-17: the pause and its reason survive Autopilot off/on and are shown in the chat list and thread.
- ADR-0002: the rule reads «not paused» straight from the conversation row.

## Considered options

1. **One nullable reason column** — replace `is_autopilot_enabled` with `pause_reason` (`SELLER` | `NEEDS_PERSON`, NULL = not paused) plus `paused_at`; drop the old column in a separate contract migration, shipped in the deploy after the code stops referencing it (see Neutral).
2. **A pause-history table** — `conversation_pauses` with one row per pause (reason, paused_at, resumed_at); the current pause is the open row.

## Decision outcome

**Chosen:** Option 1. A single nullable column makes «paused without a reason» and «a reason without a pause» unrepresentable, keeps the chat list a single-table read, and drops the misleading boolean so nobody reads it as a pause again. History is not needed by any slice-1 AC; pauses are only seeded here.

## Consequences

**Positive**
- AC-03 is the migration itself: existing rows get `pause_reason = NULL`.
- Chat list and `canBotSpeak` read one column; no join, no «two open pauses» case.

**Negative**
- No audit of who paused/resumed and when beyond the current `paused_at`; roadmap step 3 (takeover) may want history and would add it then.
- `meta-worker.ts:186`, `routes/conversations.ts:87`, the dashboard `Conversation` type and the demo mocks in `client.ts` write or read the old column and must change in the same release.

**Neutral**
- Exact column names and the enum type are finalized by `data-model`; adding a history table later does not invalidate the current-state column.
- Amended 2026-10-31 (`data-model`, owner decision): the drop of `is_autopilot_enabled` is split off as expand/contract. During a Coolify redeploy the old container's meta-worker still inserts the column (`meta-worker.ts:186`), so the drop ships in the next deploy (staged migration `04`). No backfill is needed, because NULL already means «not paused». See [[../data-model.md]].

## Links

- Spec: [[../spec.md]] AC-03, AC-04, AC-16, AC-17
- SAD: [[../sad.md]] §4, §5
- Related ADR: [[0002-evaluate-bot-may-speak-rule-at-decision-time]]
