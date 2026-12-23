---
id: T20
title: "Move the DB-backed suites out of pnpm test into test/integration with a DB-reachable skip"
layer: "tests"
deps: []
blocks: ["T21", "T22", "T23"]
acs: []
files_hint:
  - "apps/api/test/unit/"
  - "apps/api/test/integration/"
  - "apps/api/test/helpers/"
owner: "Oleksii B"
estimate: "S"
source: "review-2026-11-01 Q1"
status: "done"
step: "COMMIT"
---

# T20 — Move the DB-backed suites out of pnpm test into test/integration with a DB-reachable skip

Follow-up from the independent review: findings Q1 in [review-2026-11-01.md](../_review/review-2026-11-01.md). That record holds the cited problem, the `file:line` evidence and the agreed fix. Read it first.

## Definition of Done

`pnpm --filter @crm/api test` passes with Postgres and Redis stopped, because every suite that needs a live DB lives under test/integration (run by test:all). The integration suites skip with a reported reason, rather than failing, when the DB is unreachable (review Q1).

## Acceptance criteria

n/a: test-infrastructure change. The full text is in [spec.md §5](../spec.md).
