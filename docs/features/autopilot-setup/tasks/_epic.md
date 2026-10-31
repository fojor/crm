# Epic — autopilot-setup

> **Spec:** [spec.md](../spec.md) · **Design:** [sad.md](../sad.md) · **Data model:** [data-model.md](../data-model.md) · **API:** [openapi.yaml](../contracts/openapi.yaml) · [events.md](../contracts/events.md) · **ADRs:** [adr/](../adr/) · **UX:** [ux-flows.md](../ux-flows.md)

## Goal

A Seller can prepare a Shop for Autopilot in one card in settings — the switch, the Terms Doc and Stock Sheet links, and each Link status — and can tell bot-written messages and Paused conversations apart in the chat. Before the bot sends its first reply (roadmap step 2), the rule for where it may speak is fixed as `canBotSpeak` and the storage for bot authorship and pauses exists (spec §2 Goals). Everything stays hidden behind the rollout stage and per-Shop admission until step 2 ships.

## Scope

- **In:** `packages/db` schema + two generated migrations (expand 01–03, contract 04); `api`: `services/autopilot.ts`, `services/google-files.ts`, `routes/autopilot.ts`, changes to `routes/conversations.ts`, `queues/meta-worker.ts`, `services/events.ts`, `routes/health.ts`, `config/env.ts`, the `scripts/autopilot-admin.ts` owner script; `dashboard`: `AutopilotCard.tsx`, `SettingsView.tsx`, `ChatsList.tsx`, `ActiveChat.tsx`, `App.tsx`, `types.ts`, `api/client.ts`. Surfaces: `[backend-service, web-frontend]`.
- **Out (spec §3):** the bot answering anything; pausing or resuming by hand (step 3); private files through Google sign-in; scheduled Autopilot; bill autonomy (step 6); product-wide SLOs; background re-checks of links.

## Task map

```mermaid
flowchart LR
    T1["T1 migration: expand migration 01-03"]
    T2["T2 domain: availability + canBotSpeak"]
    T3["T3 domain: Google link parser"]
    T4["T4 infra: export check + rate limit"]
    T5["T5 ports: card + switch endpoints"]
    T6["T6 ports: file link save/remove"]
    T7["T7 app: meta-worker never pauses"]
    T8["T8 ports: chat ai sender + pause"]
    T9["T9 infra: events sender + pause"]
    T10["T10 ports: health probe"]
    T11["T11 app: admin script + seed"]
    T12["T12 ui: client calls + demo"]
    T13["T13 ui: card switch + warnings"]
    T14["T14 ui: card file fields"]
    T15["T15 ui: AI label in thread"]
    T16["T16 ui: pause icon list + thread"]
    T17["T17 tests: accuracy integration test"]
    T18["T18 migration: contract migration 04 (release B)"]
    T1 --> T2
    T3 --> T4
    T1 --> T5
    T2 --> T5
    T4 --> T6
    T5 --> T6
    T1 --> T7
    T1 --> T8
    T2 --> T8
    T2 --> T9
    T1 --> T11
    T9 --> T11
    T12 --> T13
    T13 --> T14
    T12 --> T15
    T15 --> T16
    T1 --> T17
    T2 --> T17
    T5 --> T17
    T7 --> T18
    T8 --> T18
    T16 --> T18
```

Waves (parallel within a wave unless a lane serializes them): **W1** T1, T3, T10, T12 · **W2** T2, T4, T7, T13, T15 · **W3** T5, T8, T9, T14, T16 · **W4** T6, T11, T17, T18.

Lanes (overlapping `files_hint`, serialized by `implement`): `routes/autopilot.ts` T5 → T6 · `google-files.ts` T3 → T4 · `AutopilotCard.tsx` T13 → T14 · `types.ts` / `client.ts` / `ActiveChat.tsx` / `App.tsx` T12 → T15 → T16 · `schema.ts` T1 → T18 · migrations T1, T18.

## Tasks

See [tracker.md](./tracker.md) for status. Machine contract: [tasks.json](../tasks.json).

| # | Task | Layer | Blocked by | DoD (short) |
|---|---|---|---|---|
| T1 | [Promote expand migrations 01–03: Autopilot columns, pause reason, chat-read indexes](./t01-expand-migration-autopilot-columns.md) | migration | — | Generated migration applies on a fresh DB with `0000–0003` and matches staged `01–03` |
| T2 | [Implement Autopilot availability, canBotSpeak and the sender/pause mappings](./t02-domain-availability-can-bot-speak.md) | domain | T1 | Truth-table unit tests for `isAutopilotAvailable` / `canBotSpeak` pass for AC-01, AC-02, AC-04, AC-05b, AC-07 |
| T3 | [Parse a pasted link into a Google file id and kind, refusing everything else](./t03-domain-google-link-parser.md) | domain | — | Parser unit tests over the SSRF corpus and the kind-swap cases pass (AC-12) |
| T4 | [Check a parsed file through Google's public export with a per-Shop rate limit](./t04-infra-google-export-check-rate-limit.md) | infra | T3 | Fake-fetch tests prove the ADR-0006 mapping for AC-09/AC-10 (readable), AC-11 (not shared) and AC-11b (timeout, 429, 5xx, limit, Redis down) |
| T5 | [Add GET /api/seller/autopilot and PUT /api/seller/autopilot/enabled](./t05-ports-autopilot-card-and-switch.md) | ports | T1, T2 | Route tests pass for AC-01, AC-02, AC-05, AC-06, AC-07, including the early-access bypass with `AUTOPILOT_ROLLOUT=off` and a non-admitted Shop |
| T6 | [Add PUT and DELETE /api/seller/autopilot/files/{file} with the link-check log line](./t06-ports-linked-file-save-remove.md) | ports | T4, T5 | Route tests prove every `saveLinkedFile` / `removeLinkedFile` outcome in openapi.yaml for AC-09..AC-12, AC-11b, AC-14 |
| T7 | [Stop the meta-worker writing is_autopilot_enabled; new conversations start not paused](./t07-app-meta-worker-never-paused.md) | app | T1 | Worker test proves a new conversation has `pauseReason` null and an existing pause is never overwritten (AC-03) |
| T8 | [Expose the ai sender and pauseReason in the chat list and history endpoints](./t08-ports-chat-endpoints-ai-sender-pause.md) | ports | T1, T2 | Route tests prove `ai` / `pauseReason` appear only while available and are omitted otherwise (AC-07, AC-15, AC-16, AC-17) |
| T9 | [Carry sender ai and pauseReason in NEW_MESSAGE and CONVERSATION_UPDATED events](./t09-infra-events-sender-pause-reason.md) | infra | T2 | Unit tests prove the event builder emits `ai` / `pauseReason` only while available (AC-15, AC-16, AC-17) |
| T10 | [Add the public GET /api/health/autopilot availability probe](./t10-ports-health-autopilot-probe.md) | ports | — | Unit tests prove 200 `ok` / 503 `fail` with exactly the `status` field |
| T11 | [Add the owner's autopilot-admin script: admit, revoke and staging-only seed](./t11-app-autopilot-admin-script.md) | app | T1, T9 | Script tests pass for admit, revoke and the staging-only seed refusal |
| T12 | [Add the Autopilot card calls, types and demo branches to the dashboard client](./t12-ui-client-autopilot-calls-demo.md) | ui | — | Client tests prove each call's success/error shape and the demo flag gate (AC-07) |
| T13 | [Build the Autopilot card on SCR-01: switch, availability and warnings](./t13-ui-autopilot-card-switch-warnings.md) | ui | T12 | Component tests prove the on/off/refused/hidden states and both warning kinds (AC-01, AC-02, AC-05, AC-05b, AC-07, AC-08) |
| T14 | [Add the Terms Doc and Stock Sheet fields with Link status to the Autopilot card](./t14-ui-card-file-links-link-status.md) | ui | T13 | Component tests prove readable / not linked statuses and each field error (AC-09..AC-12, AC-11b, AC-14) |
| T15 | [Show the AI label on bot-written messages in the conversation thread (SCR-03)](./t15-ui-ai-label-thread.md) | ui | T12 | Component tests prove the AI label on `ai` messages only, on load and on live arrival (AC-15) |
| T16 | [Show the pause icon with its reason in the chat list (SCR-02) and thread header (SCR-03)](./t16-ui-pause-icon-list-and-thread.md) | ui | T15 | Component tests prove both reasons in list and header, «needs a person» distinct, no icon when not paused (AC-16, AC-17) |
| T17 | [Prove the bot-may-speak accuracy over N conversations (integration)](./t17-tests-bot-may-speak-accuracy.md) | tests | T1, T2, T5 | Integration test proves 0 of N active after «off», pauses and reasons kept across off/on, and the Instagram disconnect/reconnect behaviour (AC-02, AC-03, AC-04, AC-05b) |
| T18 | [Promote contract migration 04: drop conversations.is_autopilot_enabled (release B)](./t18-contract-migration-drop-is-autopilot-enabled.md) | migration | T7, T8, T16 | Generated migration equals staged `04`, applies and reverts cleanly |

## Risks / Hard rules

- **No Shop id in any Autopilot request** — every read and write targets the signed-in Seller's own row (sad §8 Authorization, AC-06).
- **The server is the only gate** — every Autopilot change is refused and every marker omitted while Autopilot is not available (ADR-0005, AC-07).
- **The pasted link is never fetched** — only an export address built from a parsed id, fixed host, no redirects, ~4 s, first KB only, fail-closed 10-per-minute limit (ADR-0006, sad §8).
- **The switch and the meta-worker never write a pause** (ADR-0002, ADR-0003, AC-04, AC-03).
- **T18 is release B** — promote only after release A is deployed (data-model §Migrations; owner decision 2026-10-31). It is emitted `blocked` so `implement` skips it.
- **Open before T4:** the R1/R2 spike against Google's export endpoint (sad §11) is the first checklist step of T4; a mismatch with ADR-0006 stops the task.
- **Open before T11:** how the admin script detects staging is not fixed upstream — ask the owner.
- **NFR not covered by a task here:** the ≤ 2 s live-update e2e on staging (spec §6) and the p95 latencies are measured on staging / from the request log — left to `/sdd:plan-tests`. Choosing the uptime monitor stays the open sad §11 decision.
- **Follow-up, deliberately out:** reordering the meta-worker's duplicate check before the conversation update (sad §6 flag) — no AC needs it.
