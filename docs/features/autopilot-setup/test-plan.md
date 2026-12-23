---
status: Draft
owner: "Oleksii B"
reviewers: ["Implementing engineer", "Tech Lead"]
updated_at: "2026-10-31"
feature_size: "M"
---

# Test plan — autopilot-setup

A Seller turns Autopilot on and off per Shop and links an optional Terms Doc and Stock Sheet whose Link status is checked on save; the bot may speak only while Autopilot is on, Instagram is connected and the conversation is not paused; the chat shows the AI label and the pause icon with its reason; and all of it stays hidden until release and outside early access ([spec.md](spec.md) §1, §5).

Surfaces from [`sad.md`](sad.md) frontmatter: `target_surfaces: [backend-service, web-frontend]` — the backend tiers plus the frontend tiers below. The e2e-through-UI paths follow the flows in [`ux-flows.md`](ux-flows.md); there is no `screens.md`, so the states a component test covers come from the `ux-flows.md` flow nodes and the spec ACs.

## Levels

| Level | Scope | Strategy (generic — no tool names) |
|---|---|---|
| Unit | Pure logic: `canBotSpeak` and the availability matrix (rollout stage × admission), the Google link parser (file id + kind, SSRF refusal), the link-check outcome mapping and its time budget, the sender/pause mappings. | In-memory, no external dependency. The outbound fetcher is a spy so a test can assert it was never called. |
| Integration | The `api` routes, the meta-worker, the deauthorize webhook and the staged migrations against the database and the pub/sub + counter store the service owns. | Ephemeral real dependencies — a throwaway database container and a throwaway pub/sub + counter store container per suite. Google is an external system and is replaced by a local fake HTTP server that answers «readable / sign-in redirect / access denied / stall / error» on command. The datastores are never mocked. |
| Contract | The `api` ↔ `dashboard` boundary: the Autopilot card and chat responses against [`contracts/openapi.yaml`](contracts/openapi.yaml); the `NEW_MESSAGE` / `CONVERSATION_UPDATED` payloads against [`contracts/events.md`](contracts/events.md). | Validate the real response / event shape produced by the running service against the agreed documents; no hand-rolled stubs. |
| E2E | <!-- N/A: every end-to-end flow in this slice is user-facing and is covered at e2e-through-UI below. --> | — |
| Load | The three numeric latency NFRs in spec §6. | The load tool already in your repo, or e.g. k6 or Locust, run on staging. |
| Component | `AutopilotCard` (switch, two link fields, Link status, warnings, own Save outside the settings form), `SettingsView` (renders the card only when available), `ChatsList` (pause icon and reason), `ActiveChat` (AI label, pause icon in the header). | Render in a component harness with the API client faked at its boundary; assert output + behaviour, no full app boot. |
| Visual-regression | The chat list row in its three states: not paused, paused «seller», paused «needs a person» (AC-17 «told apart at a glance»). | Snapshot the render; fail on an unintended visual diff; update the baseline deliberately. |
| E2E-through-UI | The `ux-flows.md` flows US-01, US-02 and US-05 driven through the real dashboard. | In CI the rendered UI runs against a contract-shaped fake of the `api` (`page.route`) and an emulated WebSocket, so CI needs no services; the real-`api` contract is held by the contract tier. The ≤ 2 s live-update timing against the real `api` on staging is deferred to spec §8 (review 2026-11-01-2, R2-S1). |

## AC coverage

| AC (spec.md §5) | Test name (intent-based) | Level | Expected outcome |
|---|---|---|---|
| AC-01 turn on | `bot may speak in every non-paused conversation when Autopilot is on` | unit | `canBotSpeak` is true for each non-paused conversation of a connected, available Shop with the switch on |
| AC-01 turn on | `turning Autopilot on records it for the Shop` | integration | the Shop row reads on; the card read returns on; no conversation row is written |
| AC-01 turn on | `switch shows on after a successful save` | component | the card switch renders on, with no error |
| AC-01 turn on | `Seller turns Autopilot on from settings` (flow US-01 → node D) | e2e-through-UI | after reload the card still shows on |
| AC-02 turn off | `turning Autopilot off silences every conversation` | integration | the Shop row reads off; `canBotSpeak` is false for all N conversations right after the write commits (spec §6 Accuracy) |
| AC-02 turn off | `switch shows off after a successful save` | component | the card switch renders off |
| AC-03 active unless paused | `a conversation with no pause is active` | unit | `canBotSpeak` is true when the pause reason is empty and the Shop is on and connected |
| AC-03 active unless paused | `new and updated conversations are never paused by incoming messages` | integration | after the meta-worker handles a new Customer message and a message in an existing never-paused conversation, both conversations have no pause |
| AC-03 active unless paused | `existing conversations start unpaused after the migrations` | integration | on a database seeded with conversations whose old «bot off» flag is both on and off, every conversation has no pause after migrations 01–04; the down migrations run back cleanly |
| AC-04 pauses survive the switch | `a paused conversation is never active` | unit | `canBotSpeak` is false for a paused conversation whatever the switch says |
| AC-04 pauses survive the switch | `switching off and on keeps every pause and its reason` | integration | a Shop with three paused («seller» / «needs a person») and several unpaused conversations: after off then on, the same three are paused with the same reasons and every other one is active |
| AC-05 no Instagram | `turning Autopilot on without a connected Instagram account is refused` | integration | refused; the Seller is told to connect Instagram first; the switch stays off |
| AC-05 no Instagram | `card explains that Instagram must be connected first` | component | the refusal message is shown next to the switch and the switch renders off |
| AC-05b Instagram disconnected | `bot is silent while Instagram is disconnected` | unit | `canBotSpeak` is false when the Shop has no Instagram token, even with the switch on |
| AC-05b Instagram disconnected | `deauthorize keeps Autopilot on and reconnect restores speaking` | integration | after the deauthorize webhook, the switch still reads on and `canBotSpeak` is false for all conversations; after reconnecting, it is true again with no write to the switch |
| AC-05b Instagram disconnected | `card warns that Instagram is disconnected and the bot is silent` | component | the warning is shown while the switch shows on |
| AC-06 other Shop (authorization) | `a Seller cannot read or change another Shop's Autopilot settings` | integration | every Autopilot read and change only ever reaches the signed-in Seller's own Shop; no request shape addresses another Shop, and the other Shop's switch and links are unchanged and never appear in a response |
| AC-07 hidden before release (authorization) | `Autopilot is available only at the right rollout stage and admission` | unit | the availability matrix: rollout off → never; early access → only admitted Shops; all → every Shop |
| AC-07 hidden before release (authorization) | `Autopilot routes deny and chat hides Autopilot fields when not available` | integration | with rollout off, and with early access + a non-admitted Shop: the card read and every change are denied without revealing anything, and the chat list, history and live events carry no AI sender and no pause reason |
| AC-07 hidden before release (authorization) | `no Autopilot card, AI label or pause icon when not available, demo included` | component | settings render no Autopilot card; the thread renders no AI label; the list and thread render no pause icon; demo mode shows none of them until rollout all |
| AC-08 missing files | `Autopilot can be on with a file missing` | integration | turning on with no Terms Doc and/or no Stock Sheet succeeds; removing a file while on succeeds and the switch stays on |
| AC-08 missing files | `card warns for each missing file while Autopilot is on` | component | one warning per missing file with the right consequence text (delivery/refund vs stock/price); no warnings while off or when both files are linked |
| AC-09 Terms Doc readable | `a shared Terms Doc link is kept and shown readable` | integration | with the fake Google answering readable: the link and its check time are stored and returned as Link status readable |
| AC-09 Terms Doc readable | `Terms Doc field shows readable with the check time` | component | the Link status next to the Terms Doc field shows readable and the time |
| AC-09 Terms Doc readable | `Seller links a Terms Doc from settings` (flow US-02 → node H) | e2e-through-UI | after save and reload, the field holds the link and shows readable |
| AC-10 Stock Sheet readable | `a shared Stock Sheet link is kept and shown readable` | integration | same as AC-09 for the Stock Sheet field |
| AC-10 Stock Sheet readable | `Stock Sheet field shows readable with the check time` | component | the Link status next to the Stock Sheet field shows readable and the time |
| AC-11 not shared (error) | `a link that is not shared is not kept and the previous one stays` | integration | with the fake Google redirecting to sign-in or denying access: the new link is not stored; a previously readable link and its status are unchanged, otherwise the status is «not linked»; the switch and the other link are untouched |
| AC-11 not shared (error) | `card shows how to share the file and saves the rest of the card` | component | the sharing instructions appear next to that field only; the switch and the other link field still save on their own |
| AC-11b check cannot finish (error) | `a stalled or failing Google check ends within the time budget as «cannot check»` | unit | a stalled fake fetch is cut at the budget; a timeout, throttle or Google error maps to «could not check right now», never to «not shared» |
| AC-11b check cannot finish (error) | `the 11th link check in a minute is refused without calling Google` | integration | against the real counter store: ten checks pass through, the eleventh is refused as «try again in a minute» with no outbound request; changing both links in one save counts as two; previous links and statuses stay |
| AC-11b check cannot finish (error) | `counter store unavailable refuses the check` | integration | with the counter store container stopped, a link save is refused as «could not check right now», nothing is stored and the Link status stays as it was |
| AC-12 wrong kind (error) | `only native Google Docs and Sheets of the right kind are accepted` | unit | over a corpus — a Doc and Sheet with and without a tab, a Drive link to an uploaded file, a «published to the web» link, a Sheet in the Terms Doc field, a Doc in the Stock Sheet field, non-Google and internal addresses (metadata address, look-alike host, `user@host` trick): only the right native kind yields a file id; every other is refused with «this field expects …» and the outbound fetcher is never called |
| AC-12 wrong kind (error) | `a wrong-kind link is refused before any request` | integration | the link is not stored, the Seller is told which kind the field expects, and the fake Google receives no request |
| AC-13 no re-check | `saving without changing a link does not check it again` | integration | after a switch save, the fake Google receives no request and each Link status keeps its earlier time |
| AC-13 no re-check | `card sends only the fields that changed` | component | changing only the switch sends only the switch save; no link save is sent |
| AC-14 remove a link | `removing a link clears it and leaves Autopilot as it was` | integration | the link, file id and check time of that file are all cleared; the status reads «not linked»; the switch is unchanged |
| AC-14 remove a link | `card shows «not linked» after removing a link` | component | the field is empty and its Link status shows «not linked» |
| AC-15 AI label | `history and live events mark bot-written messages` | integration | for an available Shop, the history returns bot-written messages with the AI sender and Seller messages without it; the live event for a new bot-written message carries the AI sender |
| AC-15 AI label | `chat responses and message events match the agreed contract` | contract | the history response matches `openapi.yaml`; the `NEW_MESSAGE` payload matches `events.md` |
| AC-15 AI label | `bot-written messages carry the AI label on the Shop side` | component | an AI-sender message renders on the Shop side with the AI label; a Seller message renders without it, in demo mode too at rollout all |
| AC-15 AI label | `a seeded bot message appears labelled in an open dashboard within 2 s` (flow US-05 → node D) | e2e-through-UI | CI: a pushed `NEW_MESSAGE` for a bot-written message shows in the open thread with the AI label. Staging timing (the seed script records it; it shows within 2 s of the record) is deferred to spec §8 (review 2026-11-01-2, R2-S1) |
| AC-16 «seller» pause | `chat list and conversation expose the «seller» pause` | integration | for an available Shop, the list and the conversation return the pause reason «seller», with Autopilot on and off; the live conversation-updated event carries it |
| AC-16 «seller» pause | `chat list responses and conversation events match the agreed contract` | contract | the list response matches `openapi.yaml`; the `CONVERSATION_UPDATED` payload matches `events.md` |
| AC-16 «seller» pause | `pause icon with «seller» shows in the list and the thread` | component | the list row and the thread header both show the pause icon with «seller» |
| AC-17 «needs a person» pause | `chat list and conversation expose the «needs a person» pause` | integration | the list and the conversation return the pause reason «needs a person», with Autopilot on and off |
| AC-17 «needs a person» pause | `pause icon with «needs a person» shows in the list and the thread` | component | both places show the pause icon with «needs a person», with a different marker from «seller» |
| AC-17 «needs a person» pause | `«needs a person» row looks different from a «seller» row` | visual-regression (**deferred**) | the three list-row states match their approved baselines, and the «needs a person» baseline differs from the «seller» one. **Deferred** by review 2026-11-01 S5 ([_review/review-2026-11-01.md](_review/review-2026-11-01.md)); tracked in [spec.md §8](spec.md) (owner Oleksii B, due before `/sdd:specify` of roadmap step 2). Meanwhile AC-17 is asserted through visible reason text and distinct accessible names in `ChatsList.test.tsx`. |
| AC-18 cards save independently (error) | `Autopilot card saves on its own, outside the settings form` | component | a failing check on another settings card does not block or undo the Autopilot save, and a failing Autopilot field does not block another card's save |
| AC-18 cards save independently (error) | `a failing card does not block the other card` (flows US-02/US-03 → node R) | e2e-through-UI | change the Autopilot switch and another settings card where the other card fails its check: after reload the Autopilot change is kept and the other card shows its own error; and the reverse with a failing link |

## Edge cases / error paths

Each error / authorization AC above already has its own rows (AC-05, AC-06, AC-07, AC-11, AC-11b, AC-12, AC-18). Further boundary and failure cases the spec implies:

- Unsigned request to any Autopilot route → expected: refused as not signed in; nothing read or written.
- Early-access bypass — a non-admitted Shop sends the switch or a link change straight to the API (spec §6.1) → expected: denied, nothing stored (part of the AC-07 integration row; also run with rollout off).
- Turning Autopilot on when it is already on (repeated save) → expected: still on; no warning duplicated; no conversation touched.
- Revoking a Shop's admission while Autopilot is on → expected: the card and markers disappear; the switch and links are kept as they were (ADR-0005), and the bot may speak nowhere.
- Malformed link (empty string, not a URL, very long string) → expected: refused as the wrong kind of file, before any request.
- Google answers with a redirect → expected: the redirect is never followed; a 3xx to https `*.googleusercontent.com` is readable, a 3xx to `accounts.google.com` is not shared, and any other 3xx is «could not check now» (ADR-0006 amendment; sad §6 critical flow 1).
- Both links changed in one card save, one readable and one not shared → expected: the readable one is kept and shown readable; the other gets the sharing instructions; two checks are counted.
- A failed check while the field already holds a readable link → expected: the old link and its check time stay exactly as they were (no partial update of link / file id / time).
- Rate limit window rolls over → expected: after the minute passes, checks are allowed again.
- Live updates down (socket closed) → expected: the AI label and pause icon still appear via the 5 s polling fallback; this path is outside the 2 s target (component test of the polling branch).
- Demo mode before rollout all → expected: no Autopilot card, AI label or pause icon (part of the AC-07 component row).
- Seed script run against a non-staging environment → expected: refuses to seed messages or pauses.

## Test data

- Seed strategy: inline fixtures in each suite's setup, following the repo's existing integration-test form and [`data-model.md`](data-model.md) «Test fixtures»: a Shop with Autopilot available (`seller_autopilot_test`, admitted, Instagram token set); variants with the switch on, with no Instagram token, with a readable Terms Doc and Stock Sheet; N conversations `conv_seller_autopilot_test_<n>` with no pause, «seller» and «needs a person» (+ pause time); one bot-written and one Seller message in the same conversation; a second Shop for the cross-tenant rows (AC-06).
- Integration dependency: an ephemeral real database and an ephemeral real pub/sub + counter store (throwaway containers per suite), NOT mocked stores. The staged migrations 01–04 are applied to the throwaway database at suite start; the migration suite (AC-03) seeds pre-migration rows first, then applies them, then runs the down migrations. Google is a local fake HTTP server per suite; Meta's deauthorize call is a real request to the webhook route.
- Cleanup boundary: per-suite for the database (each suite uses its own ids and deletes its rows, or gets a fresh container); per-test for the counter store (the per-Shop link-check counter is reset before each test so the rate-limit rows are independent) and for the fake Google's programmed answers. Staging e2e-through-UI runs seed through the admin script and remove their seeded messages and pauses after the run.

## NFR validation (load)

Run on staging, against a real public test Doc and Sheet, with Shops admitted for the run. The rates are test parameters, not spec targets (spec §6 sets only the latency thresholds).

- **p95 ≤ 5 s — saving a changed Stock Sheet or Terms Doc link, check included** → scenario: 6 Shops each saving a changed link 9 times a minute (under the 10-per-minute limit), about 1 save/s in total, for 10 minutes; assert p95 of those saves ≤ 5 s and no request refused for any reason other than the expected outcome.
- **p95 ≤ 1 s — saving settings without a link change** → scenario: switch saves at 20 req/s spread over 20 Shops for 5 minutes; assert p95 ≤ 1 s and an error rate no higher than the baseline run.
- **≤ 2 s — AI label or pause icon appearing in an open dashboard** → scenario: 20 open dashboards on 20 Shops while the seed script records one bot-written message and one pause per Shop every 10 s for 5 minutes; assert the 95th-percentile and the maximum time from record to marker are both ≤ 2 s. (The single-Shop version of this is the AC-15 e2e-through-UI row.)
- Accuracy (0 of N active after «off») is a correctness check, covered by the AC-02 / AC-04 integration rows, not a load scenario. Availability 99.5% per month is measured by the external uptime monitor (sad §7, §10 QG-4), not by this test suite.

## CI placement

- On every PR: unit, component, contract, integration (the throwaway containers start in CI) and visual-regression (visual-regression deferred by review 2026-11-01, see the AC-17 row).
- On schedule / pre-release: e2e-through-UI (CI runs AC-01, AC-09, AC-15, AC-18 against the contract-shaped fake; the AC-15 staging timing run is deferred to spec §8) and the three load scenarios on staging.
