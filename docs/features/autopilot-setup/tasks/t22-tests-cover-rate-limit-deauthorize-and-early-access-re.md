---
id: T22
title: "Cover rate limit, deauthorize and early-access refusals on the real path"
layer: "tests"
deps: ["T20", "T21"]
blocks: []
acs: ["AC-05b", "AC-07", "AC-11b"]
files_hint:
  - "apps/api/test/integration/autopilot-files-routes.test.ts"
  - "apps/api/test/integration/autopilot-routes.test.ts"
  - "apps/api/test/integration/autopilot-accuracy.test.ts"
owner: "Oleksii B"
estimate: "M"
source: "review-2026-11-01 S7"
status: "done"
step: "COMMIT"
---

# T22 — Cover rate limit, deauthorize and early-access refusals on the real path

Follow-up from the independent review: findings S7 in [review-2026-11-01.md](../_review/review-2026-11-01.md). That record holds the cited problem, the `file:line` evidence and the agreed fix. Read it first.

## Definition of Done

Against real Redis: the 11th PUT in a minute returns 429 with Retry-After and makes no Google call; changing both fields counts two checks; a Redis outage fails closed. The accuracy suite silences the bot through the real deauthorize webhook. early_access with a non-admitted Shop returns 403 on PUT /enabled and on PUT/DELETE /files (review S7).

## Acceptance criteria

AC-05b, AC-07, AC-11b. The full text is in [spec.md §5](../spec.md).
