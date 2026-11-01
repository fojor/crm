---
id: T29
title: "Correct the test plan's e2e backend, live-timing and redirect rows"
layer: "docs"
deps: []
blocks: []
acs: ["AC-09", "AC-10", "AC-15"]
files_hint:
  - "docs/features/autopilot-setup/test-plan.md"
owner: "Oleksii B"
estimate: "S"
source: "review-2026-11-01-2 R2-S1, R2-S2"
status: "todo"
step: "SELECT"
---

# T29 — Correct the test plan's e2e backend, live-timing and redirect rows

Follow-up from the independent re-review: findings R2-S1, R2-S2 in [review-2026-11-01-2.md](../_review/review-2026-11-01-2.md). That record holds the cited problem, the `file:line` evidence and the agreed fix. Read it first.

## Definition of Done

test-plan.md says the CI e2e runs against a contract-shaped fake (not the real api), points the ≤ 2 s live-update row at the deferred staging check in spec §8, and states the redirect edge case per the amended ADR-0006 (review R2-S1, R2-S2).

## Acceptance criteria

AC-09, AC-10, AC-15. The full text is in [spec.md §5](../spec.md).
