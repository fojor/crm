---
id: T3
title: "Parse a pasted link into a Google file id and kind, refusing everything else"
layer: "domain"
deps: []
blocks: ["T4"]
acs: ["AC-12"]
files_hint:
  - "apps/api/src/services/google-files.ts"
  - "apps/api/test/unit/google-files-parser.test.ts"
owner: "Oleksii B"
estimate: "S"
context_budget: "S"   # 40 inlined lines
status: "done"
step: "COMMIT"
---

<!-- Self-contained task: work from what is inlined here. If a slice is insufficient, ambiguous,
or contradicts the code in front of you, open the named file for the full text and follow that.
Do not invent the missing part. Every inline is a snapshot from 2026-10-31; the source wins. -->

# T3 — Parse a pasted link into a Google file id and kind, refusing everything else

## Place in the sequence

- **Blocked by:** nothing — starts immediately
- **Blocks:** T4 — Check a parsed file through Google's public export with a per-Shop rate limit
- **Wave:** 1 — first wave, no prerequisites.
- **Lane:** shares files with T4 (`apps/api/src/services/google-files.ts`) — serialized, not parallel.

## Why (user story)

> **As a** Seller
> **I want** to link my Terms Doc
> **So that** the bot can answer delivery and refund questions from my own terms
>
> — `spec.md §4, US-02, verbatim` · full text: [spec.md](../spec.md)

> **As a** Seller
> **I want** to link my Stock Sheet
> **So that** the bot can later answer availability and price questions from my own sheet
>
> — `spec.md §4, US-03, verbatim` · full text: [spec.md](../spec.md)

This task makes sure only a native Google Doc or Sheet id ever leaves the parser, which is what closes SSRF and gives AC-12 its «wrong kind» answer.

## Inlined context

> | wrong kind (AC-12, no request made) | host is not `docs.google.com`, path is not `/document/d/<id>` (Terms Doc) or `/spreadsheets/d/<id>` (Stock Sheet), `/d/e/…` «published to the web», or a `drive.google.com/file/…` link |
>
> — `adr/0006-check-links-via-public-export-of-parsed-file-id.md §Decision outcome, ADR-0006 mapping table, row «wrong kind», verbatim` · full text: [0006-check-links-via-public-export-of-parsed-file-id.md](../adr/0006-check-links-via-public-export-of-parsed-file-id.md)

> link parsing (host `docs.google.com`, path `/document/d/<id>` or `/spreadsheets/d/<id>`, optional `#gid=` tab; reject `/d/e/…` and `drive.google.com/file/…`) lives in `services/google-files.ts` and runs before any outbound request
>
> — `sad.md §8, Validation row, verbatim` · full text: [sad.md](../sad.md)

> **Hard rule:** Server-side fetch of an arbitrary address — a link to a non-Google or internal address: refused before the system makes any request, with the same explanation as a wrong kind of link.
>
> — `spec.md §6.1, Abuse cases, verbatim` · full text: [spec.md](../spec.md)

> a Seller pastes a non-Google or internal address (e.g. `http://169.254.169.254/…`, `https://docs.google.com.evil.example/…`, `https://docs.google.com@evil.example/…`) … unit tests of the link parser over an SSRF corpus asserting the outbound fetcher is never called
>
> — `sad.md §10, QG-2, abridged` · full text: [sad.md](../sad.md)

> An uploaded Excel/Word file opened in Google Sheets/Docs also has a `/spreadsheets/d/<id>` or `/document/d/<id>` address, so AC-12 … may not hold … if it cannot be told apart from a native file, record it as accepted debt and amend the AC-12 copy with the owner
>
> — `sad.md §11, R2, abridged` · full text: [sad.md](../sad.md)

**Fallback:** insufficient or contradicted by the code → read the named file in full ([spec.md](../spec.md) · [sad.md](../sad.md) · [data-model.md](../data-model.md) · [openapi.yaml](../contracts/openapi.yaml) · [adr/](../adr/)) and follow it. Do not guess.

## Data delta

No DB changes.

## API contract

Internal — no API surface. (Its `wrong_kind` result becomes `400 autopilot.wrong_kind` with `details.expected: google_doc | google_sheet` in T6.)

## Acceptance criteria

### AC-12 (US-02, US-03) — error

> **Given** a Seller filling in the file fields
> **When** the Seller pastes a link that is not a native Google Doc or Google Sheet (a link to a specific tab still counts; a Drive link to an uploaded Excel or Word file, or a «published to the web» link, does not), or a Sheet into the Terms Doc field, or a Doc into the Stock Sheet field
> **Then** the system does not keep the link and tells the Seller which kind of file that field expects
>
> — `spec.md §5, AC-12, verbatim` · full text: [spec.md](../spec.md)

## Checklist

- [ ] Export `parseGoogleLink(raw, expected: 'doc' | 'sheet')` → `{ ok: true, fileId }` or `{ ok: false, code: 'wrong_kind', expected }`; trim input, parse with `URL`, compare the host exactly — `apps/api/src/services/google-files.ts`.
- [ ] Accept `/document/d/<id>/…` for `doc` and `/spreadsheets/d/<id>/…` (with or without `#gid=`) for `sheet`; reject `/d/e/…`, `drive.google.com/file/…`, any other host, userinfo in the authority, and the other kind.
- [ ] SSRF corpus + kind-swap unit tests — `apps/api/test/unit/google-files-parser.test.ts`.

## Edge cases

| Case | Behaviour |
|---|---|
| `https://docs.google.com.evil.example/document/d/x` | wrong kind (host is not exactly `docs.google.com`) |
| `https://docs.google.com@evil.example/document/d/x` | wrong kind (userinfo trick) |
| `http://169.254.169.254/…`, `localhost`, raw IP | wrong kind, no request |
| `…/spreadsheets/d/<id>/edit#gid=123` | valid Sheet id (a tab link still counts) |
| `…/document/d/e/<pub-id>/pub` | wrong kind («published to the web») |
| A Sheet pasted into the Terms Doc field (or the reverse) | wrong kind, `expected` names the field's kind |
| Uploaded `.xlsx` / `.docx` opened in Google | Indistinguishable by parsing (R2) — passes the parser; T4's spike decides |

## Definition of Done

- [ ] Parser unit tests over the SSRF corpus and the kind-swap cases pass (AC-12)
- [ ] No network module is imported by the parser (assert in test)
- [ ] every Hard Rule inlined above still holds
- [ ] lint + vet clean
