---
id: T5
title: "Add GET /api/seller/autopilot and PUT /api/seller/autopilot/enabled"
layer: "ports"
deps: ["T1", "T2"]
blocks: ["T6", "T17"]
acs: ["AC-01", "AC-02", "AC-04", "AC-05", "AC-06", "AC-07"]
files_hint:
  - "apps/api/src/routes/autopilot.ts"
  - "apps/api/src/server.ts"
  - "apps/api/test/unit/autopilot-routes.test.ts"
owner: "Oleksii B"
estimate: "M"
context_budget: "M"   # 79 inlined lines
status: "done"
step: "COMMIT"
---

<!-- Self-contained task: work from what is inlined here. If a slice is insufficient, ambiguous,
or contradicts the code in front of you, open the named file for the full text and follow that.
Do not invent the missing part. Every inline is a snapshot from 2026-10-31; the source wins. -->

# T5 — Add GET /api/seller/autopilot and PUT /api/seller/autopilot/enabled

## Place in the sequence

- **Blocked by:** T1 — Promote expand migrations 01–03: Autopilot columns, pause reason, chat-read indexes · T2 — Implement Autopilot availability, canBotSpeak and the sender/pause mappings
- **Blocks:** T6 — Add PUT and DELETE /api/seller/autopilot/files/{file} with the link-check log line · T17 — Prove the bot-may-speak accuracy over N conversations (integration)
- **Wave:** 3 — after its deepest prerequisite (wave 2).
- **Lane:** shares files with T6 (`apps/api/src/routes/autopilot.ts`) — serialized, not parallel.

## Why (user story)

> **As a** Seller
> **I want** to turn Autopilot on and off for my Shop
> **So that** the bot may answer Customers when I am not there, and stops when I say so
>
> — `spec.md §4, US-01, verbatim` · full text: [spec.md](../spec.md)

This task lets the Seller read the card and flip the switch on their own Shop only, refused when Autopilot is not available or Instagram is not connected.

## Inlined context

> Api->>Db: read Shop row (availability, Instagram token)
> alt Autopilot not available for this Shop → denied, nothing revealed
> else Instagram not connected → refused, connect Instagram first
> else allowed → set Autopilot on for the Shop row only
>
> — `sad.md §6, Critical flow 2, abridged` · full text: [sad.md](../sad.md)

> **Hard rule:** no Autopilot request carries a Shop id — every read and write targets the signed-in Seller's own `sellers` row, so another Shop's settings or links cannot be addressed at all (AC-06, spec §6.1 cross-tenant)
>
> — `sad.md §8, Authorization row, verbatim` · full text: [sad.md](../sad.md)

> **Hard rule:** Every Autopilot change is refused when false; chat history and events then omit the `ai` sender and the pause reason (bot messages render on the Shop side without a label) and the dashboard renders no Autopilot UI (AC-07).
>
> — `sad.md §8, Availability gate row, abridged` · full text: [sad.md](../sad.md)

> **Chosen:** Option 1. Separate requests are separate transactions, so independence holds by construction, a switch change never waits for Google, and an unchanged link is simply not sent (AC-13).
>
> — `adr/0007-save-each-autopilot-field-with-its-own-request.md §Decision outcome, ADR-0007, verbatim` · full text: [0007-save-each-autopilot-field-with-its-own-request.md](../adr/0007-save-each-autopilot-field-with-its-own-request.md)

> JWT check via `extractSellerFromRequest`, `@fastify/sensible` reply helpers with Ukrainian user-facing messages, route-local zod schemas … Every new dashboard endpoint needs a demo branch in `apps/dashboard/src/api/client.ts`
>
> — `sad.md §2, Conventions, abridged` · full text: [sad.md](../sad.md)

> `tasks`/`implement`: register `routes/autopilot.ts` with prefix `/api/seller/autopilot` next to `sellerRoutes`, and add a demo branch per operation in `client.ts` (sad §2).
>
> — `contracts/api-sync-report.md §D, open points, verbatim` · full text: [api-sync-report.md](../contracts/api-sync-report.md)

**Fallback:** insufficient or contradicted by the code → read the named file in full ([spec.md](../spec.md) · [sad.md](../sad.md) · [data-model.md](../data-model.md) · [openapi.yaml](../contracts/openapi.yaml) · [adr/](../adr/)) and follow it. Do not guess.

## Data delta

| Table | Column | Change |
|---|---|---|
| `sellers` | `autopilot_enabled` | written (switch only) |
| `sellers` | `autopilot_admitted`, `ig_access_token`, `terms_doc_url`, `terms_doc_checked_at`, `stock_sheet_url`, `stock_sheet_checked_at` | read-only (by PK) |
| `conversations` | `pause_reason` | **never written** by the switch (AC-04) |

— `data-model.md §Entities, sellers, abridged` · full text: [data-model.md](../data-model.md)

## API contract

- `GET /api/seller/autopilot` (`getAutopilotCard`) → `200 { data: AutopilotCard }` — `available: true, enabled, instagramConnected, termsDoc, stockSheet` (each `LinkedFile { status: readable|not_linked, url, checkedAt }`) — or `200 { data: { available: false } }` with no other field · errors: `401 auth.unauthorized`, `404 seller.not_found`.
- `PUT /api/seller/autopilot/enabled` (`setAutopilotEnabled`) body `{ enabled: boolean }` (additionalProperties false) → `200 AutopilotCardResponse` · errors: `400 request.invalid_body`, `401 auth.unauthorized`, `403 autopilot.not_available`, `404 seller.not_found`, `409 autopilot.instagram_disconnected` (on only; off is always allowed).
- Error body (new routes): `{ statusCode, code, error, message, details? }`, Ukrainian `message` — e.g. 409 «Спочатку підключіть Instagram-акаунт», 403 «Автопілот недоступний для цього магазину».

— `contracts/openapi.yaml, operationId getAutopilotCard + setAutopilotEnabled + components.responses, abridged` · full text: [openapi.yaml](../contracts/openapi.yaml)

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

### AC-04 (US-01) — domain invariant

> **Given** a Shop with three Paused conversations
> **When** the Seller turns Autopilot off and later on again
> **Then** those three conversations stay paused with the same pause reasons and every other conversation is active — the invariant «switching Autopilot never clears a pause»
>
> — `spec.md §5, AC-04, verbatim` · full text: [spec.md](../spec.md)

### AC-05 (US-01) — cross-context

> **Given** a Seller whose Shop has no connected Instagram account
> **When** the Seller tries to turn Autopilot on
> **Then** the system refuses and tells the Seller that the Instagram account must be connected first
>
> — `spec.md §5, AC-05, verbatim` · full text: [spec.md](../spec.md)

### AC-06 (US-01) — authorization

> **Given** a Seller of one Shop
> **When** that Seller tries to view or change the Autopilot settings of another Shop
> **Then** the system denies it and reveals nothing about the other Shop's settings or linked files
>
> — `spec.md §5, AC-06, verbatim` · full text: [spec.md](../spec.md)

### AC-07 (US-01) — authorization

> **Given** Autopilot has not been released yet (it is released together with roadmap step 2), or the Shop is not admitted to early access after that release
> **When** its Seller opens settings or the chat
> **Then** no Autopilot section, AI label or pause icon is shown and Autopilot cannot be turned on for that Shop; demo mode likewise shows none of them until Autopilot is opened to all Sellers. Before the release, this slice is verified on staging only
>
> — `spec.md §5, AC-07, verbatim` · full text: [spec.md](../spec.md)

## Checklist

- [ ] Create the Fastify plugin with a route-local zod schema; resolve the Shop only from `extractSellerFromRequest` — `apps/api/src/routes/autopilot.ts`.
- [ ] `GET /` → `{ available: false }` when `isAutopilotAvailable` is false, else the full card (Link status derived from `<file>_url` / `<file>_checked_at`).
- [ ] `PUT /enabled` → 403 when not available, 409 when turning on with `ig_access_token` NULL, else `UPDATE sellers SET autopilot_enabled` for the own row only; respond with the card.
- [ ] Set `err.code` on every error so the body carries `code`.
- [ ] Register with prefix `/api/seller/autopilot` next to `sellerRoutes` — `apps/api/src/server.ts`.
- [ ] Route tests in the `conversations-routes.test.ts` style (`buildServer` + `signJwt`): `AUTOPILOT_ROLLOUT=off`, `early_access` + non-admitted, admitted on/off, Instagram disconnected — `apps/api/test/unit/autopilot-routes.test.ts`.

## Edge cases

| Case | Behaviour |
|---|---|
| Body carries a `sellerId` / Shop id | `400 request.invalid_body` (additionalProperties false); no other Shop is addressable (AC-06) |
| Not available, `PUT /enabled` | `403 autopilot.not_available`, nothing about the settings revealed (AC-07) |
| Not available, `GET /` | `200 { available: false }` only |
| Turn on with Instagram disconnected | `409 autopilot.instagram_disconnected` (AC-05) |
| Turn off with Instagram disconnected | Allowed |
| Turn on with no files linked | Allowed — the warnings are derived in the UI (AC-08) |
| Valid JWT, Shop row deleted | `404 seller.not_found` |

## Definition of Done

- [ ] Route tests pass for AC-01, AC-02, AC-05, AC-06, AC-07, including the early-access bypass with `AUTOPILOT_ROLLOUT=off` and a non-admitted Shop
- [ ] A test proves the switch writes no `conversations` row (AC-04)
- [ ] Response bodies validate against the `openapi.yaml` schemas
- [ ] every Hard Rule inlined above still holds
- [ ] lint + vet clean
