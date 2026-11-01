---
id: T19
title: "Treat a 307 to googleusercontent.com as readable and accept /u/<n>/ links"
layer: "infra"
deps: []
blocks: ["T28"]
acs: ["AC-09", "AC-10", "AC-11b", "AC-12"]
files_hint:
  - "apps/api/src/services/google-files.ts"
  - "apps/api/test/unit/google-files-check.test.ts"
  - "apps/api/test/unit/google-files-parser.test.ts"
  - "docs/features/autopilot-setup/adr/0006-check-links-via-public-export-of-parsed-file-id.md"
owner: "Oleksii B"
estimate: "S"
source: "review-2026-11-01 S1, S4"
status: "done"
step: "COMMIT"
---

# T19 — Treat a 307 to googleusercontent.com as readable and accept /u/<n>/ links

Follow-up from the independent review: findings S1, S4 in [review-2026-11-01.md](../_review/review-2026-11-01.md). That record holds the cited problem, the `file:line` evidence and the agreed fix. Read it first.

## Definition of Done

A fake-fetch 307 whose Location is https *.googleusercontent.com maps to readable (no hop followed); a Location on any other host still maps to cannot_check, and accounts.google.com to not_shared. The parser accepts /document/u/<n>/d/<id> and /spreadsheets/u/<n>/d/<id> with the right kind and id. ADR-0006's mapping table records the observed 307 (review S1, S4).

## Acceptance criteria

AC-09, AC-10, AC-11b, AC-12. The full text is in [spec.md §5](../spec.md).
