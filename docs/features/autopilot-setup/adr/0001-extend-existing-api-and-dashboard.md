---
status: Accepted
owner: "Oleksii B"
reviewers: ["Tech Lead"]
updated_at: "2026-10-31"
feature_size: "M"
ticket: "roadmap step 1 — autopilot-setup"
---

# 0001 — Extend the existing api and dashboard for autopilot-setup

- **Status:** Accepted
- **Date:** 2026-10-31
- **Deciders:** Oleksii B (owner), design session

## Context

autopilot-setup touches two surfaces: the Seller-facing settings and chat UI (ux-flows SCR-01..03) and a backend that stores the Autopilot settings, checks Google links and owns the bot-may-speak rule (sad.md §3). Both already exist as the `api` (Fastify) and `dashboard` (React SPA) containers, which share the JWT, the Postgres schema and the `seller:events` WebSocket channel. Later roadmap steps add the LLM bot, so the question is whether Autopilot gets its own backend now or grows inside `api`.

## Decision drivers

- §1 QG-1 Accuracy: the bot-may-speak rule must read the same rows that hold pauses, messages and the Instagram connection — all in the `api`-owned schema.
- §2 Organisational: one developer, 1–2 sprints, no new paid or account-bound services.
- §2 Technical: existing conventions (route plugins, `extractSellerFromRequest`, demo branches in `client.ts`) cover every need of this slice.

## Considered options

1. **Extend the existing `api` and `dashboard`** — a new route file and service in `apps/api`, a new settings card and chat markers in `apps/dashboard`.
2. **A new `apps/autopilot` backend service plus the dashboard** — its own Coolify deployment, which would later host the LLM logic of roadmap step 2.

## Decision outcome

**Chosen:** Option 1. `target_surfaces: [backend-service, web-frontend]`, both delivered by the existing containers. A separate service would still have to read and write the `api`-owned `conversations`, `messages` and `sellers` tables, so its boundary would be nominal while doubling deployment, JWT and CORS setup for a single developer.

## Consequences

**Positive**
- No new deployment unit, no new auth or CORS wiring; one migration stream.
- The bot-may-speak rule lives next to the data it reads.

**Negative**
- `apps/api` and `apps/dashboard` keep growing as monoliths (`SettingsView.tsx` is already 1381 lines); mitigated by putting the slice in new files (§5).

**Neutral**
- Roadmap step 2 may still add a `worker` surface (a BullMQ queue inside `api`, per the `meta-incoming` precedent) or extract a service later; it reuses the rule from §4 either way.
- UI architecture stays the existing SPA (no router/store); the Autopilot card is its own component outside the settings `<form>` — recorded inline in sad.md §4, not as an ADR, because server rendering is excluded by the stack.

## Links

- Spec: [[../spec.md]] §1, §4 (US-01..US-06)
- SAD: [[../sad.md]] §4, §5
- Related ADR: —
