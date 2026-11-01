---
id: T28
title: "Add the e2e-through-UI and contract tests from the test plan"
layer: "tests"
deps: ["T19", "T21", "T23", "T24", "T25", "T26"]
blocks: []
acs: ["AC-01", "AC-09", "AC-15", "AC-16", "AC-18"]
files_hint:
  - "apps/e2e/tests/"
  - "apps/api/test/integration/autopilot-contract.test.ts"
  - "docs/features/autopilot-setup/test-plan.md"
owner: "Oleksii B"
estimate: "M"
source: "review-2026-11-01 S5"
status: "done"
step: "COMMIT"
---

# T28 — Add the e2e-through-UI and contract tests from the test plan

Follow-up from the independent review: findings S5 in [review-2026-11-01.md](../_review/review-2026-11-01.md). That record holds the cited problem, the `file:line` evidence and the agreed fix. Read it first.

## Definition of Done

Playwright specs in apps/e2e cover AC-01 (turn on), AC-09 (save a readable Terms Doc, with Google stubbed), AC-15 (an AI message arrives in an open thread) and AC-18 (independent saves); API contract tests validate the real route responses and event payloads against openapi.yaml and events.md; test-plan.md marks the AC-17 visual-regression row deferred (review S5).

## Acceptance criteria

AC-01, AC-09, AC-15, AC-16, AC-18. The full text is in [spec.md §5](../spec.md).
