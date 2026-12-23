---
id: T17
title: "Prove the bot-may-speak accuracy over N conversations (integration)"
layer: "tests"
deps: ["T1", "T2", "T5"]
blocks: []
acs: ["AC-02", "AC-03", "AC-04", "AC-05b"]
files_hint:
  - "apps/api/test/integration/autopilot-accuracy.test.ts"
owner: "Oleksii B"
estimate: "S"
context_budget: "M"   # 48 inlined lines
status: "done"
step: "COMMIT"
---

<!-- Self-contained task: work from what is inlined here. If a slice is insufficient, ambiguous,
or contradicts the code in front of you, open the named file for the full text and follow that.
Do not invent the missing part. Every inline is a snapshot from 2026-10-31; the source wins. -->

# T17 — Prove the bot-may-speak accuracy over N conversations (integration)

## Place in the sequence

- **Blocked by:** T1 — Promote expand migrations 01–03: Autopilot columns, pause reason, chat-read indexes · T2 — Implement Autopilot availability, canBotSpeak and the sender/pause mappings · T5 — Add GET /api/seller/autopilot and PUT /api/seller/autopilot/enabled
- **Blocks:** nothing
- **Wave:** 4 — after its deepest prerequisite (wave 3).
- **Lane:** own lane.

## Why (user story)

> **As a** Seller
> **I want** to turn Autopilot on and off for my Shop
> **So that** the bot may answer Customers when I am not there, and stops when I say so
>
> — `spec.md §4, US-01, verbatim` · full text: [spec.md](../spec.md)

This task is the measured evidence for the Accuracy NFR: «off» silences every conversation and switching never clears a pause.

## Inlined context

> | Accuracy — Autopilot off takes effect | 0 of N conversations count as active for the bot once «off» is confirmed | automated test over a Shop with N conversations; from roadmap step 2, also an audit of bot-written messages against the time Autopilot was switched off |
>
> — `spec.md §6, NFR Accuracy, verbatim` · full text: [spec.md](../spec.md)

> **When:** a Shop with N conversations (some never paused, some paused with «seller» or «needs a person», including one created just before the switch) has Autopilot switched off, and later on again; separately, its Instagram token is cleared and restored.
> - **How verify:** automated test over a Shop with N conversations calling `canBotSpeak` for each after the «off» write commits
>
> — `sad.md §10, QG-1, abridged` · full text: [sad.md](../sad.md)

> Conversations: N rows `conv_seller_autopilot_test_<n>` with `pauseReason` `null`, `'SELLER'` and `'NEEDS_PERSON'` (+ `pausedAt`). These are the fixtures for QG-1 (the accuracy test over N conversations, AC-04).
>
> — `data-model.md §Test fixtures, conversations, verbatim` · full text: [data-model.md](../data-model.md)

**Fallback:** insufficient or contradicted by the code → read the named file in full ([spec.md](../spec.md) · [sad.md](../sad.md) · [data-model.md](../data-model.md) · [openapi.yaml](../contracts/openapi.yaml) · [adr/](../adr/)) and follow it. Do not guess.

## Data delta

No DB changes. (Fixtures only, inline in `beforeAll` with `.onConflictDoNothing()`, `example.test` emails.)

## API contract

Calls `PUT /api/seller/autopilot/enabled` (T5) to switch; no new surface.

## Acceptance criteria

### AC-02 (US-01) — happy path

> **Given** a Seller whose Shop has Autopilot on
> **When** the Seller turns Autopilot off
> **Then** the system records Autopilot as off, settings show it as off, and the bot is allowed to speak in no conversation
>
> — `spec.md §5, AC-02, verbatim` · full text: [spec.md](../spec.md)

### AC-03 (US-01) — domain invariant

> **Given** a Shop with Autopilot on
> **When** a Customer starts a new conversation, or writes in an existing conversation that was never paused
> **Then** that conversation counts as active for the bot without any action from the Seller — the invariant «a conversation is active unless paused». Every conversation that exists when this slice is released starts as not paused; today's per-conversation «bot off» value is not carried over as a pause
>
> — `spec.md §5, AC-03, verbatim` · full text: [spec.md](../spec.md)

### AC-04 (US-01) — domain invariant

> **Given** a Shop with three Paused conversations
> **When** the Seller turns Autopilot off and later on again
> **Then** those three conversations stay paused with the same pause reasons and every other conversation is active — the invariant «switching Autopilot never clears a pause»
>
> — `spec.md §5, AC-04, verbatim` · full text: [spec.md](../spec.md)

### AC-05b (US-01) — cross-context

> **Given** a Shop with Autopilot on
> **When** its Instagram account gets disconnected
> **Then** Autopilot stays on, the bot is allowed to speak in no conversation while the account is disconnected, settings warn the Seller that Instagram is disconnected and the bot is silent, and once the account is reconnected the bot is allowed to speak again without the Seller turning Autopilot back on
>
> — `spec.md §5, AC-05b, verbatim` · full text: [spec.md](../spec.md)

## Checklist

- [ ] Seed one Shop (`autopilotAdmitted: true`, token set) and N conversations mixing never-paused, `SELLER`, `NEEDS_PERSON` — `apps/api/test/integration/autopilot-accuracy.test.ts`.
- [ ] Switch on → `canBotSpeakFor` true for exactly the never-paused ones; off → 0 of N; on again → same set and same reasons.
- [ ] Clear `ig_access_token` → 0 of N; restore → previous set, switch never written.
- [ ] Run under `pnpm --filter api test:all` (Docker Postgres).

## Edge cases

| Case | Behaviour |
|---|---|
| Conversation created right before «off» | Counted in the 0 of N |
| No Docker | Integration tier reported NON-red per `require_integration: auto` |

## Definition of Done

- [ ] Integration test proves 0 of N active after «off», pauses and reasons kept across off/on, and the Instagram disconnect/reconnect behaviour (AC-02, AC-03, AC-04, AC-05b)
- [ ] every Hard Rule inlined above still holds
- [ ] lint + vet clean
