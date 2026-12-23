---
id: T6
title: "Add PUT and DELETE /api/seller/autopilot/files/{file} with the link-check log line"
layer: "ports"
deps: ["T4", "T5"]
blocks: []
acs: ["AC-09", "AC-10", "AC-11", "AC-11b", "AC-12", "AC-14", "AC-18"]
files_hint:
  - "apps/api/src/routes/autopilot.ts"
  - "apps/api/test/unit/autopilot-files-routes.test.ts"
owner: "Oleksii B"
estimate: "M"
context_budget: "M"   # 97 inlined lines
status: "done"
step: "COMMIT"
---

<!-- Self-contained task: work from what is inlined here. If a slice is insufficient, ambiguous,
or contradicts the code in front of you, open the named file for the full text and follow that.
Do not invent the missing part. Every inline is a snapshot from 2026-10-31; the source wins. -->

# T6 — Add PUT and DELETE /api/seller/autopilot/files/{file} with the link-check log line

## Place in the sequence

- **Blocked by:** T4 — Check a parsed file through Google's public export with a per-Shop rate limit · T5 — Add GET /api/seller/autopilot and PUT /api/seller/autopilot/enabled
- **Blocks:** nothing
- **Wave:** 4 — after its deepest prerequisite (wave 3).
- **Lane:** shares files with T5 (`apps/api/src/routes/autopilot.ts`) — serialized, not parallel.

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

> **As a** Seller
> **I want** to see the Link status of each linked file
> **So that** I know whether the bot can read it and when that was last checked
>
> — `spec.md §4, US-04, verbatim` · full text: [spec.md](../spec.md)

This task saves or removes one file link per request, keeping the previous link and Link status on every failure so nothing else on the card is blocked.

## Inlined context

> Api->>Api: check JWT, own Shop, Autopilot available
> Api->>Api: parse link to file id and kind
> alt not a native Google Doc → wrong kind, this field expects a Google Doc
> else valid Doc id → count one link check for this Shop this minute
>   alt limit of 10 reached or Redis unavailable → could not check now, try again in a minute
>   else → fetch public export of the file id, no redirects
>     readable → store link, file id and check time
>     redirect to sign-in or access denied → not shared, how to share the file, previous link kept
>     timeout, throttled or Google error → could not check now, previous link kept
>
> — `sad.md §6, Critical flow 1, abridged` · full text: [sad.md](../sad.md)

> The three columns of a file are written together or cleared together, in one `UPDATE` (link saved: all three set; link removed: all three NULL, AC-14; failed check: none touched, AC-11/AC-11b).
>
> — `data-model.md §Entities, sellers, Link status, verbatim` · full text: [data-model.md](../data-model.md)

> one structured log line per link check with Shop id, field, outcome (`readable` / `not_shared` / `cannot_check` / `wrong_kind`), whether it was the first check of that field, and duration
>
> — `sad.md §7, Monitoring — Metrics, abridged` · full text: [sad.md](../sad.md)

> **Hard rule:** never log fetched file content
>
> — `sad.md §8, Logging row, verbatim` · full text: [sad.md](../sad.md)

> **Hard rule:** Data leak through link sharing — a Seller keeps Customer personal data in a file shared with anyone who has the link: settings tell the Seller that anyone with the link can open the file and that it should hold only stock, prices and terms.
>
> — `spec.md §6.1, Abuse cases, verbatim` · full text: [spec.md](../spec.md)

**Fallback:** insufficient or contradicted by the code → read the named file in full ([spec.md](../spec.md) · [sad.md](../sad.md) · [data-model.md](../data-model.md) · [openapi.yaml](../contracts/openapi.yaml) · [adr/](../adr/)) and follow it. Do not guess.

## Data delta

| Table | Column | Change |
|---|---|---|
| `sellers` | `terms_doc_url`, `terms_doc_file_id`, `terms_doc_checked_at` | written together (readable save) / all NULL (remove) / untouched (any failure) |
| `sellers` | `stock_sheet_url`, `stock_sheet_file_id`, `stock_sheet_checked_at` | same, for the Stock Sheet |
| `sellers` | `autopilot_enabled` | **never written** here (AC-14) |

— `data-model.md §Entities, sellers, abridged` · full text: [data-model.md](../data-model.md)

## API contract

- `PUT /api/seller/autopilot/files/{file}` (`saveLinkedFile`), `file ∈ terms-doc | stock-sheet`, body `{ url: string (minLength 1) }` → `200 AutopilotCardResponse` · errors: `400 autopilot.wrong_kind` (`details: { field, expected: google_doc|google_sheet }`, no outbound request), `400 request.invalid_body`, `401`, `403 autopilot.not_available`, `404 seller.not_found`, `422 autopilot.not_shared` (`details.field`, sharing instructions), `429 autopilot.cannot_check` (`Retry-After` 1–60, `details.reason: rate_limited`), `503 autopilot.cannot_check` (`details.reason: upstream_unavailable`).
- `DELETE /api/seller/autopilot/files/{file}` (`removeLinkedFile`) → `200` with that field `not_linked`; no outbound request and no link-check count; removing an empty field is a no-op · errors: `401`, `403`, `404`.
- `details.field` is `termsDoc` | `stockSheet`. 429 and 503 share the same `code` and Ukrainian text, without sharing instructions.

— `contracts/openapi.yaml, operationId saveLinkedFile + removeLinkedFile, abridged` · full text: [openapi.yaml](../contracts/openapi.yaml)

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

### AC-12 (US-02, US-03) — error

> **Given** a Seller filling in the file fields
> **When** the Seller pastes a link that is not a native Google Doc or Google Sheet (a link to a specific tab still counts; a Drive link to an uploaded Excel or Word file, or a «published to the web» link, does not), or a Sheet into the Terms Doc field, or a Doc into the Stock Sheet field
> **Then** the system does not keep the link and tells the Seller which kind of file that field expects
>
> — `spec.md §5, AC-12, verbatim` · full text: [spec.md](../spec.md)

### AC-14 (US-04) — happy path

> **Given** a Seller with a linked Terms Doc or Stock Sheet
> **When** the Seller removes that link and saves
> **Then** its Link status shows «not linked» and Autopilot stays as it was
>
> — `spec.md §5, AC-14, verbatim` · full text: [spec.md](../spec.md)

### AC-18 (US-01, US-02, US-03) — error

> **Given** a Seller who changed the Autopilot card and another settings card
> **When** one of the two fails its check
> **Then** the Autopilot card is saved and checked independently of the other settings cards, and its failure never undoes or blocks another card, nor another card's failure the Autopilot card
>
> — `spec.md §5, AC-18, verbatim` · full text: [spec.md](../spec.md)

## Checklist

- [ ] Add `PUT /files/:file` and `DELETE /files/:file` to the plugin; same session + availability guard as T5 — `apps/api/src/routes/autopilot.ts`.
- [ ] PUT: `parseGoogleLink` → 400 on `wrong_kind`; `consumeLinkCheck` → 429/503; `checkGoogleFile` → 422/503; only `readable` writes the three columns in one `UPDATE`.
- [ ] DELETE: clear the three columns of that field only; respond with the card.
- [ ] Emit the structured `[GoogleFiles]` log line per check (Shop id, field, outcome, first-check flag = the field was empty before, duration); never the body.
- [ ] Route tests with `google-files` mocked: each outcome, previous link kept on each failure, switch untouched, the other field untouched — `apps/api/test/unit/autopilot-files-routes.test.ts`.

## Edge cases

| Case | Behaviour |
|---|---|
| Field held a readable link, new link not shared | 422; the old link and its `checkedAt` stay (AC-11) |
| Field empty, new link not shared | 422; Link status stays `not_linked` |
| 11th check this minute | 429 with `Retry-After`; no outbound request (AC-11b) |
| Both links changed in one card save | Two requests, two counted checks; one failing never undoes the other (AC-11, AC-18) |
| Internal address pasted | 400 `wrong_kind`, outbound fetcher never called (spec §6.1) |
| DELETE on an empty field | 200, same state, no write |

## Definition of Done

- [ ] Route tests prove every `saveLinkedFile` / `removeLinkedFile` outcome in openapi.yaml for AC-09..AC-12, AC-11b, AC-14
- [ ] Tests prove a failure leaves the previous link, the other field and the switch unchanged (AC-11, AC-18)
- [ ] A test asserts the link-check log line has no file content
- [ ] every Hard Rule inlined above still holds
- [ ] lint + vet clean
