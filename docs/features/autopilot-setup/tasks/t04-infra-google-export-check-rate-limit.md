---
id: T4
title: "Check a parsed file through Google's public export with a per-Shop rate limit"
layer: "infra"
deps: ["T3"]
blocks: ["T6"]
acs: ["AC-09", "AC-10", "AC-11", "AC-11b"]
files_hint:
  - "apps/api/src/services/google-files.ts"
  - "apps/api/test/unit/google-files-check.test.ts"
owner: "Oleksii B"
estimate: "M"
context_budget: "M"   # 57 inlined lines
status: "done"
step: "COMMIT"
---

<!-- Self-contained task: work from what is inlined here. If a slice is insufficient, ambiguous,
or contradicts the code in front of you, open the named file for the full text and follow that.
Do not invent the missing part. Every inline is a snapshot from 2026-10-31; the source wins. -->

# T4 — Check a parsed file through Google's public export with a per-Shop rate limit

## Place in the sequence

- **Blocked by:** T3 — Parse a pasted link into a Google file id and kind, refusing everything else
- **Blocks:** T6 — Add PUT and DELETE /api/seller/autopilot/files/{file} with the link-check log line
- **Wave:** 2 — after its deepest prerequisite (wave 1).
- **Lane:** shares files with T3 (`apps/api/src/services/google-files.ts`) — serialized, not parallel.

## Why (user story)

> **As a** Seller
> **I want** to see the Link status of each linked file
> **So that** I know whether the bot can read it and when that was last checked
>
> — `spec.md §4, US-04, verbatim` · full text: [spec.md](../spec.md)

This task produces the Link status outcome — readable, not shared, or could not check now — without ever fetching the pasted string.

## Inlined context

> | readable (store link + check time) | `200` within the timeout |
> | not shared (AC-11 instructions) | redirect to Google sign-in, `401`, `403`, `404` |
> | could not check now (AC-11b) | timeout (~4 s budget), network error, `429`, `5xx`, or the Shop's 10-per-minute counter exhausted |
>
> Only the first kilobytes of the body are read; the content is never stored or judged in this slice. The per-Shop counter is a Redis key with a 60 s expiry; if Redis is unavailable the check answers «could not check now» rather than skipping the limit.
>
> — `adr/0006-check-links-via-public-export-of-parsed-file-id.md §Decision outcome, ADR-0006 mapping table + counter, abridged` · full text: [0006-check-links-via-public-export-of-parsed-file-id.md](../adr/0006-check-links-via-public-export-of-parsed-file-id.md)

> **Hard rule:** the fetched address is always built by the system from a parsed id; fixed host, redirects disabled, ~4 s timeout, only the first kilobytes read, no cookies or credentials sent
>
> — `sad.md §8, Outbound fetch (SSRF) row, verbatim` · full text: [sad.md](../sad.md)

> 10 link checks per minute per Shop (spec §6.1); a Redis counter keyed by Shop and minute with a 60 s expiry; changing both links counts two. Fails closed — Redis unavailable ⇒ «could not check now»
>
> — `sad.md §8, Rate limiting row, verbatim` · full text: [sad.md](../sad.md)

> Spike before `/sdd:tasks`: check a shared Doc, a shared Sheet, a private file and a deleted file against the export endpoint and record the real responses
>
> — `sad.md §11, R1, abridged` · full text: [sad.md](../sad.md)

> | Latency p95 — saving a changed Stock Sheet or Terms Doc link, check included | ≤ 5 s | API request log for settings saves that change a link |
>
> — `spec.md §6, NFR latency row 1, verbatim` · full text: [spec.md](../spec.md)

**Fallback:** insufficient or contradicted by the code → read the named file in full ([spec.md](../spec.md) · [sad.md](../sad.md) · [data-model.md](../data-model.md) · [openapi.yaml](../contracts/openapi.yaml) · [adr/](../adr/)) and follow it. Do not guess.

## Data delta

No DB changes. (Redis only: key per Shop and minute, `EX 60`.)

## API contract

Internal — no API surface. (Outcomes map in T6 to `200`, `422 autopilot.not_shared`, `429` / `503 autopilot.cannot_check` with `details.reason: rate_limited | upstream_unavailable`.)

## Acceptance criteria

### AC-09 (US-02) — happy path

> **Given** a Seller with a Terms Doc shared as «anyone with the link can view»
> **When** the Seller pastes its link into the Terms Doc field and saves
> **Then** the system reads the file, keeps the link, and shows the Link status as readable with the time of the check
>
> — `spec.md §5, AC-09, verbatim` · full text: [spec.md](../spec.md)

### AC-10 (US-03) — happy path

> **Given** a Seller with a Stock Sheet shared as «anyone with the link can view»
> **When** the Seller pastes its link into the Stock Sheet field and saves
> **Then** the system reads the file, keeps the link, and shows the Link status as readable with the time of the check
>
> — `spec.md §5, AC-10, verbatim` · full text: [spec.md](../spec.md)

### AC-11 (US-02, US-03) — error

> **Given** a Seller with a Terms Doc or Stock Sheet that is not shared as «anyone with the link can view»
> **When** the Seller pastes its link and saves
> **Then** the system does not keep the link, explains how to share the file so it can be read, and a failing link never blocks saving the Shop's other settings — including the Autopilot switch and the other file link in the same card, each of which is saved on its own; if the field already held a readable link, that link and its Link status stay as they were, otherwise the Link status stays «not linked»
>
> — `spec.md §5, AC-11, verbatim` · full text: [spec.md](../spec.md)

### AC-11b (US-02, US-03, US-04) — error

> **Given** a Seller who pastes a new Terms Doc or Stock Sheet link
> **When** the check cannot finish — Google does not answer, the check runs out of time, or the Shop has already used its 10 link checks this minute (changing both links in one save counts as two checks)
> **Then** the system does not keep the new link, keeps the previous link and Link status as they were, and tells the Seller the file could not be checked right now and to try again in a minute — without the sharing instructions of AC-11. Link status only ever shows «readable» with the check time, or «not linked»
>
> — `spec.md §5, AC-11b, verbatim` · full text: [spec.md](../spec.md)

## Checklist

- [ ] **First, the R1/R2 spike** (blocked by nothing but network): request the export of a shared Doc, a shared Sheet, a private file, a deleted file and an uploaded `.xlsx`/`.docx` by id; record status codes + `Location` in a comment in the test file. If they contradict the ADR-0006 table, stop and report — do not adapt the mapping silently.
- [ ] `consumeLinkCheck(redis, sellerId)`: `INCR` a key per Shop and minute with `EXPIRE 60`; >10 → `rate_limited`; any Redis error → `upstream_unavailable` (fail closed) — `apps/api/src/services/google-files.ts`.
- [ ] `checkGoogleFile(kind, fileId)`: build the export URL on `docs.google.com` from the id, `redirect: 'manual'`, ~4 s `AbortSignal.timeout`, read at most the first KB, no cookies; map per the table.
- [ ] Unit tests with a fake fetch (200, 302 to sign-in, 401/403/404, 429, 5xx, stalled > 4 s) and a fake Redis (11th call, thrown error) — `apps/api/test/unit/google-files-check.test.ts`.

## Edge cases

| Case | Behaviour |
|---|---|
| Google redirects to sign-in | `not_shared` — the redirect is not followed |
| Google stalls past the budget | `cannot_check` (`upstream_unavailable`) within ~4 s |
| 11th check in a minute | `cannot_check` (`rate_limited`), no outbound request |
| Redis down | `cannot_check` (`upstream_unavailable`), no outbound request (fail closed) |
| 200 with a large body | Readable after the first KB; the body is discarded, never logged |

## Definition of Done

- [ ] Fake-fetch tests prove the ADR-0006 mapping for AC-09/AC-10 (readable), AC-11 (not shared) and AC-11b (timeout, 429, 5xx, limit, Redis down)
- [ ] A stalled-Google test returns within the ~4 s budget
- [ ] Spike results recorded; any mismatch with ADR-0006 reported, not patched over
- [ ] every Hard Rule inlined above still holds
- [ ] lint + vet clean
