---
id: T27
title: "Prove AC-18 independence in both failing directions"
layer: "tests"
deps: ["T26"]
blocks: []
acs: ["AC-18"]
files_hint:
  - "apps/dashboard/src/components/settings/__tests__/"
owner: "Oleksii B"
estimate: "S"
source: "review-2026-11-01 S6"
status: "done"
step: "COMMIT"
---

# T27 — Prove AC-18 independence in both failing directions

Follow-up from the independent review: findings S6 in [review-2026-11-01.md](../_review/review-2026-11-01.md). That record holds the cited problem, the `file:line` evidence and the agreed fix. Read it first.

## Definition of Done

Another card's save rejecting leaves the Autopilot change in place, and an Autopilot link check failing leaves the settings form save succeeding — both asserted in component tests (review S6).

## Acceptance criteria

AC-18. The full text is in [spec.md §5](../spec.md).
