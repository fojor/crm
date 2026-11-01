---
id: T23
title: "Seed an existing conversation, never hang on Redis, and type-check the admin script"
layer: "app"
deps: ["T20"]
blocks: ["T28"]
acs: ["AC-15", "AC-16", "AC-17"]
files_hint:
  - "apps/api/scripts/autopilot-admin.ts"
  - "apps/api/test/integration/autopilot-admin.test.ts"
  - "apps/api/tsconfig.scripts.json"
  - "apps/api/package.json"
owner: "Oleksii B"
estimate: "M"
source: "review-2026-11-01 S3, Q10, Q11"
status: "done"
step: "COMMIT"
---

# T23 — Seed an existing conversation, never hang on Redis, and type-check the admin script

Follow-up from the independent review: findings S3, Q10, Q11 in [review-2026-11-01.md](../_review/review-2026-11-01.md). That record holds the cited problem, the `file:line` evidence and the agreed fix. Read it first.

## Definition of Done

`seed <sellerId> <conversationId>` appends one AI_AGENT message and sets a pause on that existing conversation and publishes NEW_MESSAGE then CONVERSATION_UPDATED; a publish that does not answer within a short timeout prints a warning and the script exits; `pnpm --filter @crm/api check-types` also type-checks scripts/ (review S3, Q10, Q11).

## Acceptance criteria

AC-15, AC-16, AC-17. The full text is in [spec.md §5](../spec.md).
