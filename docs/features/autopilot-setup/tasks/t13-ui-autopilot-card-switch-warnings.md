---
id: T13
title: "Build the Autopilot card on SCR-01: switch, availability and warnings"
layer: "ui"
deps: ["T12"]
blocks: ["T14"]
acs: ["AC-01", "AC-02", "AC-05", "AC-05b", "AC-07", "AC-08", "AC-18"]
files_hint:
  - "apps/dashboard/src/components/settings/AutopilotCard.tsx"
  - "apps/dashboard/src/components/settings/SettingsView.tsx"
  - "apps/dashboard/src/components/settings/__tests__/AutopilotCard.test.tsx"
owner: "Oleksii B"
estimate: "M"
context_budget: "M"   # 71 inlined lines
status: "done"
step: "COMMIT"
---

<!-- Self-contained task: work from what is inlined here. If a slice is insufficient, ambiguous,
or contradicts the code in front of you, open the named file for the full text and follow that.
Do not invent the missing part. Every inline is a snapshot from 2026-10-31; the source wins. -->

# T13 — Build the Autopilot card on SCR-01: switch, availability and warnings

## Place in the sequence

- **Blocked by:** T12 — Add the Autopilot card calls, types and demo branches to the dashboard client
- **Blocks:** T14 — Add the Terms Doc and Stock Sheet fields with Link status to the Autopilot card
- **Wave:** 2 — after its deepest prerequisite (wave 1).
- **Lane:** shares files with T14 (`apps/dashboard/src/components/settings/AutopilotCard.tsx`, `apps/dashboard/src/components/settings/__tests__/AutopilotCard.test.tsx`) — serialized, not parallel.

## Why (user story)

> **As a** Seller
> **I want** to turn Autopilot on and off for my Shop
> **So that** the bot may answer Customers when I am not there, and stops when I say so
>
> — `spec.md §4, US-01, verbatim` · full text: [spec.md](../spec.md)

This task gives the Seller the switch in settings, with its own save, and the warnings that tell them when the bot will hand questions to a person or is silent.

## Inlined context

> The Autopilot card is a new component (`apps/dashboard/src/components/settings/AutopilotCard.tsx`) with its own local state and its own Save, rendered **outside** the single settings `<form>` (`SettingsView.tsx:650`) — HTML forbids a form inside a form, and AC-18 needs independent saves.
>
> — `sad.md §4, UI architecture, verbatim` · full text: [sad.md](../sad.md)

> | SCR-01 | Settings · Autopilot card | Turn Autopilot on and off, link the Stock Sheet and the Terms Doc, see each Link status and the warnings | Settings tab in the sidebar (desktop) or bottom navigation (mobile) | Any other tab |
>
> — `ux-flows.md §Screen inventory, SCR-01, verbatim` · full text: [ux-flows.md](../ux-flows.md)

> States built here: hidden (AC-07, node X) · on (D) · off, pauses kept (I) · refused: connect Instagram first (C) · warning per missing file (F) · warning: Instagram disconnected, bot silent (H).
>
> — `ux-flows.md §Flows, Flow US-01 nodes, abridged` · full text: [ux-flows.md](../ux-flows.md)

> The warnings for a missing file (AC-08) and for a disconnected Instagram (AC-05b) are derived by the UI from `enabled`, `instagramConnected` and each file's `status`.
>
> — `contracts/openapi.yaml paths./api/seller/autopilot.get, getAutopilotCard description, verbatim` · full text: [openapi.yaml](../contracts/openapi.yaml)

Reuse: the Tailwind card pattern of the Checkbox card (`SettingsView.tsx:1139`), `Toast.tsx`, `Icons.tsx`; no component library, no router, no store. `docs/design-system.md` does not exist yet, so there is no inventory beyond these.

— `sad.md §2, Conventions + architecture-map.md §Frontend, abridged` · full text: [sad.md](../sad.md)

**Fallback:** insufficient or contradicted by the code → read the named file in full ([spec.md](../spec.md) · [sad.md](../sad.md) · [data-model.md](../data-model.md) · [openapi.yaml](../contracts/openapi.yaml) · [adr/](../adr/)) and follow it. Do not guess.

## Data delta

No DB changes.

## API contract

Calls `getAutopilotCard` and `setAutopilotEnabled` through the T12 client; renders `409 autopilot.instagram_disconnected` and `403 autopilot.not_available` messages next to the switch.

— `contracts/openapi.yaml, operationId setAutopilotEnabled, abridged` · full text: [openapi.yaml](../contracts/openapi.yaml)

## Acceptance criteria

### AC-01 (US-01) — happy path

> **Given** a Seller whose Shop has its Instagram account connected and Autopilot off
> **When** the Seller turns Autopilot on
> **Then** the system records Autopilot as on for the Shop, settings show it as on, and the bot is allowed to speak in every conversation that is not paused
>
> — `spec.md §5, AC-01, verbatim` · full text: [spec.md](../spec.md)

### AC-02 (US-01) — happy path

> **Given** a Seller whose Shop has Autopilot on
> **When** the Seller turns Autopilot off
> **Then** the system records Autopilot as off, settings show it as off, and the bot is allowed to speak in no conversation
>
> — `spec.md §5, AC-02, verbatim` · full text: [spec.md](../spec.md)

### AC-05 (US-01) — cross-context

> **Given** a Seller whose Shop has no connected Instagram account
> **When** the Seller tries to turn Autopilot on
> **Then** the system refuses and tells the Seller that the Instagram account must be connected first
>
> — `spec.md §5, AC-05, verbatim` · full text: [spec.md](../spec.md)

### AC-05b (US-01) — cross-context

> **Given** a Shop with Autopilot on
> **When** its Instagram account gets disconnected
> **Then** Autopilot stays on, the bot is allowed to speak in no conversation while the account is disconnected, settings warn the Seller that Instagram is disconnected and the bot is silent, and once the account is reconnected the bot is allowed to speak again without the Seller turning Autopilot back on
>
> — `spec.md §5, AC-05b, verbatim` · full text: [spec.md](../spec.md)

### AC-07 (US-01) — authorization

> **Given** Autopilot has not been released yet (it is released together with roadmap step 2), or the Shop is not admitted to early access after that release
> **When** its Seller opens settings or the chat
> **Then** no Autopilot section, AI label or pause icon is shown and Autopilot cannot be turned on for that Shop; demo mode likewise shows none of them until Autopilot is opened to all Sellers. Before the release, this slice is verified on staging only
>
> — `spec.md §5, AC-07, verbatim` · full text: [spec.md](../spec.md)

### AC-08 (US-01) — happy path

> **Given** a Seller whose Shop is missing the Stock Sheet, the Terms Doc, or both
> **When** the Seller turns Autopilot on, or removes a file while Autopilot is on
> **Then** the system allows it, and for as long as Autopilot is on and a file is missing the Autopilot card shows a warning for each missing file: without the Terms Doc, delivery and refund questions will be handed to a person; without the Stock Sheet, stock and price questions will be handed to a person
>
> — `spec.md §5, AC-08, verbatim` · full text: [spec.md](../spec.md)

### AC-18 (US-01, US-02, US-03) — error

> **Given** a Seller who changed the Autopilot card and another settings card
> **When** one of the two fails its check
> **Then** the Autopilot card is saved and checked independently of the other settings cards, and its failure never undoes or blocks another card, nor another card's failure the Autopilot card
>
> — `spec.md §5, AC-18, verbatim` · full text: [spec.md](../spec.md)

## Checklist

- [ ] Create the card: load state with `getAutopilotCard`; render nothing when `available` is false — `apps/dashboard/src/components/settings/AutopilotCard.tsx`.
- [ ] Switch with its own Save calling `setAutopilotEnabled`; show the server's error text on 409 / 403.
- [ ] Derived warnings: per missing file while `enabled` (Ukrainian copy from AC-08); Instagram disconnected and bot silent while `enabled && !instagramConnected`.
- [ ] Render `<AutopilotCard />` **outside** the settings `<form>` — `apps/dashboard/src/components/settings/SettingsView.tsx`.
- [ ] Component tests (Testing Library, as `SettingsView.test.tsx`) for each state and for independence from the settings form submit — `.../__tests__/AutopilotCard.test.tsx`.

## Edge cases

| Case | Behaviour |
|---|---|
| `available: false` | No card, no section heading (AC-07) |
| Turn on rejected with 409 | Switch stays off; message «Спочатку підключіть Instagram-акаунт» (AC-05) |
| Settings form submit fails | Autopilot card state untouched (AC-18) |
| Autopilot off, files missing | No file warnings (AC-08 applies only while on) |

## Definition of Done

- [ ] Component tests prove the on/off/refused/hidden states and both warning kinds (AC-01, AC-02, AC-05, AC-05b, AC-07, AC-08)
- [ ] A test proves the card is outside the settings `<form>` and saves independently (AC-18)
- [ ] every Hard Rule inlined above still holds
- [ ] lint + vet clean
