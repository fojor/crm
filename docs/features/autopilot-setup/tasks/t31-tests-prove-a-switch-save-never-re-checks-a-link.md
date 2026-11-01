---
id: T31
title: "Prove a switch save never re-checks a link (AC-13 integration)"
layer: "tests"
deps: []
blocks: []
acs: ["AC-13"]
files_hint:
  - "apps/api/test/integration/autopilot-routes.test.ts"
owner: "Oleksii B"
estimate: "S"
source: "review-2026-11-01-2 R2-S4"
status: "done"
step: "COMMIT"
---

# T31 — Prove a switch save never re-checks a link (AC-13 integration)

Follow-up from the independent re-review: findings R2-S4 in [review-2026-11-01-2.md](../_review/review-2026-11-01-2.md). That record holds the cited problem, the `file:line` evidence and the agreed fix. Read it first.

## Definition of Done

An integration test saves PUT /enabled for a Shop with stored links and asserts Google receives no request and each file's checked-at time is unchanged (review R2-S4).

## Acceptance criteria

AC-13. The full text is in [spec.md §5](../spec.md).
