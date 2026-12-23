---
id: T14
title: "Add the Terms Doc and Stock Sheet fields with Link status to the Autopilot card"
layer: "ui"
deps: ["T13"]
blocks: []
acs: ["AC-09", "AC-10", "AC-11", "AC-11b", "AC-12", "AC-13", "AC-14"]
files_hint:
  - "apps/dashboard/src/components/settings/AutopilotCard.tsx"
  - "apps/dashboard/src/components/settings/__tests__/AutopilotCard.test.tsx"
owner: "Oleksii B"
estimate: "M"
context_budget: "M"   # 81 inlined lines
status: "done"
step: "COMMIT"
---

<!-- Self-contained task: work from what is inlined here. If a slice is insufficient, ambiguous,
or contradicts the code in front of you, open the named file for the full text and follow that.
Do not invent the missing part. Every inline is a snapshot from 2026-10-31; the source wins. -->

# T14 — Add the Terms Doc and Stock Sheet fields with Link status to the Autopilot card

## Place in the sequence

- **Blocked by:** T13 — Build the Autopilot card on SCR-01: switch, availability and warnings
- **Blocks:** nothing
- **Wave:** 3 — after its deepest prerequisite (wave 2).
- **Lane:** shares files with T13 (`apps/dashboard/src/components/settings/AutopilotCard.tsx`, `apps/dashboard/src/components/settings/__tests__/AutopilotCard.test.tsx`) — serialized, not parallel.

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

This task lets the Seller link, change or remove each file and see its Link status, with errors shown next to that field only.

## Inlined context

> States built here: field error, expects a Google Doc / Sheet (AC-12) · try again in a minute, previous link kept (AC-11b) · how to share the file, previous link kept (AC-11) · Link status readable with check time (AC-09/AC-10) · not linked (AC-14) · unchanged statuses, no new check (AC-13).
>
> — `ux-flows.md §Flows, Flows US-02, US-03, US-04 nodes, abridged` · full text: [ux-flows.md](../ux-flows.md)

> alt Stock Sheet field unchanged → no link request sent, Link status and check time unchanged
> else field changed → save the Stock Sheet link, only this field
> …
> UI-->>U: result next to the Stock Sheet field only, switch and Terms Doc untouched
>
> — `sad.md §6, «Seller saves a Stock Sheet link», abridged` · full text: [sad.md](../sad.md)

> **Hard rule:** settings tell the Seller that anyone with the link can open the file and that it should hold only stock, prices and terms.
>
> — `spec.md §6.1, Abuse cases — data leak, verbatim` · full text: [spec.md](../spec.md)

Reuse: the Tailwind card pattern of the Checkbox card (`SettingsView.tsx:1139`), `Toast.tsx`, `Icons.tsx`; no component library, no router, no store. `docs/design-system.md` does not exist yet, so there is no inventory beyond these.

— `sad.md §2, Conventions, abridged` · full text: [sad.md](../sad.md)

**Fallback:** insufficient or contradicted by the code → read the named file in full ([spec.md](../spec.md) · [sad.md](../sad.md) · [data-model.md](../data-model.md) · [openapi.yaml](../contracts/openapi.yaml) · [adr/](../adr/)) and follow it. Do not guess.

## Data delta

No DB changes.

## API contract

Calls `saveLinkedFile` (only for a changed field) and `removeLinkedFile` (field cleared) through the T12 client. Maps `details.field` + `code`: `autopilot.wrong_kind` → «which kind of file this field expects» (`details.expected`), `autopilot.not_shared` → sharing instructions, `autopilot.cannot_check` → «try again in a minute», no sharing instructions.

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

### AC-13 (US-04) — happy path

> **Given** a Seller whose linked files were checked earlier
> **When** the Seller saves other settings without changing either link
> **Then** the files are not checked again and each Link status keeps its earlier result and time
>
> — `spec.md §5, AC-13, verbatim` · full text: [spec.md](../spec.md)

### AC-14 (US-04) — happy path

> **Given** a Seller with a linked Terms Doc or Stock Sheet
> **When** the Seller removes that link and saves
> **Then** its Link status shows «not linked» and Autopilot stays as it was
>
> — `spec.md §5, AC-14, verbatim` · full text: [spec.md](../spec.md)

## Checklist

- [ ] Add the two fields with their Link status («readable» + check time, or «not linked») and the privacy note — `apps/dashboard/src/components/settings/AutopilotCard.tsx`.
- [ ] On card Save: send `saveLinkedFile` only for a field whose value changed, `removeLinkedFile` for a cleared field; nothing for an unchanged field; each request independent of the switch.
- [ ] Show each error under its own field; on failure keep the previous value and status.
- [ ] Component tests for every state above and for «unchanged field sends no request» — `.../__tests__/AutopilotCard.test.tsx`.

## Edge cases

| Case | Behaviour |
|---|---|
| Both links changed, one fails | The other link and the switch still save; error shown only under the failing field (AC-11, AC-18) |
| Unchanged links, switch saved | No file request; statuses and times unchanged (AC-13) |
| Link removed while Autopilot on | «not linked» plus the AC-08 warning for that file |
| `cannot_check` | No sharing instructions (AC-11b) |

## Definition of Done

- [ ] Component tests prove readable / not linked statuses and each field error (AC-09..AC-12, AC-11b, AC-14)
- [ ] A test proves an unchanged field sends no request (AC-13)
- [ ] every Hard Rule inlined above still holds
- [ ] lint + vet clean
