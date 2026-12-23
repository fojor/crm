---
id: T26
title: "Keep the typed link on failure, show load errors, and announce card feedback"
layer: "ui"
deps: []
blocks: ["T27", "T28"]
acs: ["AC-02", "AC-05", "AC-07", "AC-11", "AC-11b", "AC-12"]
files_hint:
  - "apps/dashboard/src/components/settings/AutopilotCard.tsx"
  - "apps/dashboard/src/components/settings/__tests__/AutopilotCard.test.tsx"
owner: "Oleksii B"
estimate: "M"
source: "review-2026-11-01 Q3, Q4, Q7"
status: "done"
step: "COMMIT"
---

# T26 — Keep the typed link on failure, show load errors, and announce card feedback

Follow-up from the independent review: findings Q3, Q4, Q7 in [review-2026-11-01.md](../_review/review-2026-11-01.md). That record holds the cited problem, the `file:line` evidence and the agreed fix. Read it first.

## Definition of Done

A failed link save keeps the typed value so Save stays enabled; a card load failure other than available:false or 403 not_available shows an error with Retry; error elements carry role=alert and each input is aria-describedby its status and error (review Q3, Q4, Q7).

## Acceptance criteria

AC-02, AC-05, AC-07, AC-11, AC-11b, AC-12. The full text is in [spec.md §5](../spec.md).
