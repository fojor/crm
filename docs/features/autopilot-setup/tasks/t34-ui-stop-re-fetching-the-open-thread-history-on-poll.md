---
id: T34
title: "Stop re-fetching the open thread's history on every poll"
layer: "ui"
deps: ["T32"]
blocks: []
acs: []
files_hint:
  - "apps/dashboard/src/App.tsx"
  - "apps/dashboard/src/__tests__/App-conversations.test.tsx"
owner: "Oleksii B"
estimate: "S"
source: "review-2026-11-01-2 R2-Q4"
status: "done"
step: "COMMIT"
---

# T34 — Stop re-fetching the open thread's history on every poll

Follow-up from the independent re-review: findings R2-Q4 in [review-2026-11-01-2.md](../_review/review-2026-11-01-2.md). That record holds the cited problem, the `file:line` evidence and the agreed fix. Read it first.

## Definition of Done

syncFreshData no longer fetches the thread history for pauseReason (the list carries it); the wrong comment is removed; merging pauseReason on thread open stays (review R2-Q4).

## Acceptance criteria

none (quality / contract fidelity). The full text is in [spec.md §5](../spec.md).
