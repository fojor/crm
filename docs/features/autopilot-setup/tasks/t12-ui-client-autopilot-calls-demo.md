---
id: T12
title: "Add the Autopilot card calls, types and demo branches to the dashboard client"
layer: "ui"
deps: []
blocks: ["T13", "T15"]
acs: ["AC-07"]
files_hint:
  - "apps/dashboard/src/api/client.ts"
  - "apps/dashboard/src/types.ts"
  - "apps/dashboard/src/api/__tests__/client-autopilot.test.ts"
owner: "Oleksii B"
estimate: "S"
context_budget: "S"   # 35 inlined lines
status: "done"
step: "COMMIT"
---

<!-- Self-contained task: work from what is inlined here. If a slice is insufficient, ambiguous,
or contradicts the code in front of you, open the named file for the full text and follow that.
Do not invent the missing part. Every inline is a snapshot from 2026-10-31; the source wins. -->

# T12 — Add the Autopilot card calls, types and demo branches to the dashboard client

## Place in the sequence

- **Blocked by:** nothing — starts immediately
- **Blocks:** T13 — Build the Autopilot card on SCR-01: switch, availability and warnings · T15 — Show the AI label on bot-written messages in the conversation thread (SCR-03)
- **Wave:** 1 — first wave, no prerequisites.
- **Lane:** shares files with T15 (`apps/dashboard/src/api/client.ts`, `apps/dashboard/src/types.ts`); T16 (`apps/dashboard/src/api/client.ts`, `apps/dashboard/src/types.ts`) — serialized, not parallel.

## Why (user story)

> **As a** Seller
> **I want** to turn Autopilot on and off for my Shop
> **So that** the bot may answer Customers when I am not there, and stops when I say so
>
> — `spec.md §4, US-01, verbatim` · full text: [spec.md](../spec.md)

This task gives the card its four API calls and keeps demo mode free of Autopilot until it is opened to all Sellers.

## Inlined context

> Every new dashboard endpoint needs a demo branch in `apps/dashboard/src/api/client.ts` (demo mode, `?demo=true`).
>
> — `sad.md §2, Conventions, verbatim` · full text: [sad.md](../sad.md)

> | Dashboard demo flag (Autopilot visible in demo mode) | Cloudflare Pages build variable | off | off (on only when the stage is `all`) |
>
> — `sad.md §7, Configuration per environment, verbatim` · full text: [sad.md](../sad.md)

> Demo mode, which never calls the API, follows a dashboard build variable that is only switched on for stage `all`.
>
> — `adr/0005-gate-autopilot-by-rollout-stage-and-shop-admission.md §Decision outcome, ADR-0005, verbatim` · full text: [0005-gate-autopilot-by-rollout-stage-and-shop-admission.md](../adr/0005-gate-autopilot-by-rollout-stage-and-shop-admission.md)

The flag's name is not fixed upstream; use a `VITE_`-prefixed build variable (e.g. `VITE_AUTOPILOT_DEMO`) and document it next to the other dashboard env vars.

**Fallback:** insufficient or contradicted by the code → read the named file in full ([spec.md](../spec.md) · [sad.md](../sad.md) · [data-model.md](../data-model.md) · [openapi.yaml](../contracts/openapi.yaml) · [adr/](../adr/)) and follow it. Do not guess.

## Data delta

No DB changes.

## API contract

Calls this task wraps (all JWT, no Shop id in any request):
- `GET /api/seller/autopilot` → `{ data: AutopilotCard | { available: false } }`.
- `PUT /api/seller/autopilot/enabled` `{ enabled }` → `AutopilotCardResponse`; errors carry `code` (`autopilot.not_available`, `autopilot.instagram_disconnected`).
- `PUT /api/seller/autopilot/files/{terms-doc|stock-sheet}` `{ url }` → `AutopilotCardResponse`; errors `autopilot.wrong_kind | not_shared | cannot_check` with `details.field`.
- `DELETE /api/seller/autopilot/files/{file}` → `AutopilotCardResponse`.

— `contracts/openapi.yaml, operationIds getAutopilotCard / setAutopilotEnabled / saveLinkedFile / removeLinkedFile, abridged` · full text: [openapi.yaml](../contracts/openapi.yaml)

## Acceptance criteria

### AC-07 (US-01) — authorization

> **Given** Autopilot has not been released yet (it is released together with roadmap step 2), or the Shop is not admitted to early access after that release
> **When** its Seller opens settings or the chat
> **Then** no Autopilot section, AI label or pause icon is shown and Autopilot cannot be turned on for that Shop; demo mode likewise shows none of them until Autopilot is opened to all Sellers. Before the release, this slice is verified on staging only
>
> — `spec.md §5, AC-07, verbatim` · full text: [spec.md](../spec.md)

## Checklist

- [ ] Add `AutopilotCard`, `LinkedFile`, `AutopilotError` types (mirroring openapi) — `apps/dashboard/src/types.ts`.
- [ ] Add `getAutopilotCard`, `setAutopilotEnabled`, `saveLinkedFile`, `removeLinkedFile` that surface `code` / `details` on error — `apps/dashboard/src/api/client.ts`.
- [ ] Demo branch per call: `{ available: false }` unless the demo flag is on; with it on, a local card state like `indirect_demo_settings_v1`.
- [ ] Export `isAutopilotDemoEnabled()` for T15/T16.
- [ ] Client tests with mocked `fetch` and demo on/off — `apps/dashboard/src/api/__tests__/client-autopilot.test.ts`.

## Edge cases

| Case | Behaviour |
|---|---|
| Demo mode, flag off | `getAutopilotCard` → `{ available: false }`; no network call (AC-07) |
| Error response | Caller receives `code`, `message`, `details.field` |

## Definition of Done

- [ ] Client tests prove each call's success/error shape and the demo flag gate (AC-07)
- [ ] `pnpm --filter dashboard` type-check green
- [ ] every Hard Rule inlined above still holds
- [ ] lint + vet clean
