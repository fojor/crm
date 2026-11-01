---
id: T30
title: "Document the 2048-character link limit and make the contract validator strict"
layer: "contract"
deps: []
blocks: []
acs: []
files_hint:
  - "docs/features/autopilot-setup/contracts/openapi.yaml"
  - "apps/api/test/helpers/openapi-contract.ts"
  - "apps/api/test/integration/autopilot-contract.test.ts"
owner: "Oleksii B"
estimate: "S"
source: "review-2026-11-01-2 R2-S3, R2-Q3"
status: "todo"
step: "SELECT"
---

# T30 — Document the 2048-character link limit and make the contract validator strict

Follow-up from the independent re-review: findings R2-S3, R2-Q3 in [review-2026-11-01-2.md](../_review/review-2026-11-01-2.md). That record holds the cited problem, the `file:line` evidence and the agreed fix. Read it first.

## Definition of Done

openapi.yaml LinkedFileChange.url declares maxLength: 2048 and the 400 description names the limit; the contract validator supports maxLength and throws on any schema keyword it does not support (description/example ignored), with self-tests (review R2-S3, R2-Q3).

## Acceptance criteria

none (quality / contract fidelity). The full text is in [spec.md §5](../spec.md).
