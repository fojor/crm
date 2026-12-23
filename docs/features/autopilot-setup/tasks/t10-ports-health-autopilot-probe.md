---
id: T10
title: "Add the public GET /api/health/autopilot availability probe"
layer: "ports"
deps: []
blocks: []
acs: []
files_hint:
  - "apps/api/src/routes/health.ts"
  - "apps/api/test/unit/health-autopilot.test.ts"
owner: "Oleksii B"
estimate: "S"
context_budget: "S"   # 25 inlined lines
status: "done"
step: "COMMIT"
---

<!-- Self-contained task: work from what is inlined here. If a slice is insufficient, ambiguous,
or contradicts the code in front of you, open the named file for the full text and follow that.
Do not invent the missing part. Every inline is a snapshot from 2026-10-31; the source wins. -->

# T10 — Add the public GET /api/health/autopilot availability probe

## Place in the sequence

- **Blocked by:** nothing — starts immediately
- **Blocks:** nothing
- **Wave:** 1 — first wave, no prerequisites.
- **Lane:** own lane.

## Why (user story)

> **As a** Seller
> **I want** to turn Autopilot on and off for my Shop
> **So that** the bot may answer Customers when I am not there, and stops when I say so
>
> — `spec.md §4, US-01, verbatim` · full text: [spec.md](../spec.md)

This task gives the external uptime monitor something to poll for the 99.5% availability target of the settings and chat-history surfaces (an NFR, not a §5 AC).

## Inlined context

> a new probe `/api/health/autopilot` reads the Autopilot settings and chat-history paths (`sellers`, `conversations`, `messages`) with a trivial query and returns only ok/fail — no Shop data. Which monitor polls it is an open decision (§11, owner Oleksii B, before the Autopilot release with roadmap step 2).
>
> — `sad.md §7, Monitoring — Availability, abridged` · full text: [sad.md](../sad.md)

> **Hard rule:** No new paid or account-bound services … the uptime monitor (spec §6 availability row) must be self-hosted (e.g. in Coolify) or a free service that needs no payment card.
>
> — `sad.md §2, Organisational, abridged` · full text: [sad.md](../sad.md)

**Fallback:** insufficient or contradicted by the code → read the named file in full ([spec.md](../spec.md) · [sad.md](../sad.md) · [data-model.md](../data-model.md) · [openapi.yaml](../contracts/openapi.yaml) · [adr/](../adr/)) and follow it. Do not guess.

## Data delta

No DB changes. (Trivial read of `sellers`, `conversations`, `messages`, e.g. `SELECT 1 … LIMIT 1` per table.)

## API contract

- `GET /api/health/autopilot` (`getAutopilotHealth`), `security: []` (public) → `200 { status: ok }` when all three reads succeed, `503 { status: fail }` otherwise. No other field, no Shop data.

— `contracts/openapi.yaml, operationId getAutopilotHealth, abridged` · full text: [openapi.yaml](../contracts/openapi.yaml)

## Acceptance criteria

This task has no spec §5 AC; its acceptance is the NFR row below.

> | Availability — reading Autopilot settings and loading chat history in the dashboard | 99.5% per month, counted from the Autopilot release (with roadmap step 2) | external uptime monitor on those two surfaces, monthly SLO window |
>
> — `spec.md §6, NFR Availability (no §5 AC — this task's acceptance), verbatim` · full text: [spec.md](../spec.md)

## Checklist

- [ ] Add the route to the existing health plugin (registered under `/api`) — `apps/api/src/routes/health.ts`.
- [ ] Unit test: 200 ok with a working DB; 503 fail when one query throws; body has exactly `status` — `apps/api/test/unit/health-autopilot.test.ts`.

## Edge cases

| Case | Behaviour |
|---|---|
| One table read throws | `503 { status: fail }` |
| No token | Still served (public) |
| Any error detail | Never in the body |

## Definition of Done

- [ ] Unit tests prove 200 `ok` / 503 `fail` with exactly the `status` field
- [ ] Choosing the monitor stays the open §11 decision (not done here)
- [ ] every Hard Rule inlined above still holds
- [ ] lint + vet clean
