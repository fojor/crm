---
id: T21
title: "Log the [GoogleFiles] line through console.info and cap the link length"
layer: "ports"
deps: ["T20"]
blocks: ["T22", "T28"]
acs: ["AC-09", "AC-12"]
files_hint:
  - "apps/api/src/routes/autopilot.ts"
  - "apps/api/test/integration/autopilot-files-routes.test.ts"
owner: "Oleksii B"
estimate: "S"
source: "review-2026-11-01 Q2, Q9"
status: "done"
step: "COMMIT"
---

# T21 — Log the [GoogleFiles] line through console.info and cap the link length

Follow-up from the independent review: findings Q2, Q9 in [review-2026-11-01.md](../_review/review-2026-11-01.md). That record holds the cited problem, the `file:line` evidence and the agreed fix. Read it first.

## Definition of Done

Every PUT /files/{file} emits one `[GoogleFiles]` JSON line through console.info whatever the Fastify log level is (asserted on console output), and a url longer than 2048 characters is refused with 400 request.invalid_body without a check (review Q2, Q9).

## Acceptance criteria

AC-09, AC-12. The full text is in [spec.md §5](../spec.md).
