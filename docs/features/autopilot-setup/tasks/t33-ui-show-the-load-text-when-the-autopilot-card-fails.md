---
id: T33
title: "Show the load text when the Autopilot card fails to load"
layer: "ui"
deps: []
blocks: []
acs: ["AC-02", "AC-07"]
files_hint:
  - "apps/dashboard/src/components/settings/AutopilotCard.tsx"
  - "apps/dashboard/src/components/settings/__tests__/AutopilotCard.test.tsx"
owner: "Oleksii B"
estimate: "S"
source: "review-2026-11-01-2 R2-Q2"
status: "done"
step: "COMMIT"
---

# T33 — Show the load text when the Autopilot card fails to load

Follow-up from the independent re-review: findings R2-Q2 in [review-2026-11-01-2.md](../_review/review-2026-11-01-2.md). That record holds the cited problem, the `file:line` evidence and the agreed fix. Read it first.

## Definition of Done

A failed card load shows «Не вдалося завантажити Автопілот» (the server message only for a network failure, status 0), never the save text or raw server text; tested with a 502 (review R2-Q2).

## Acceptance criteria

AC-02, AC-07. The full text is in [spec.md §5](../spec.md).
