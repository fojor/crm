---
status: Draft
owner: "Oleksii B"
reviewers: ["Tech Lead", "Security Lead"]
updated_at: "2026-10-31"
feature_size: "M"
target_surfaces: [backend-service, web-frontend]  # filled in §4 — subset of: backend-service | web-frontend | mobile-app | desktop-app | cli | worker | library-sdk. Read (never re-derived) by api/sequences/tasks/plan-tests/review → _shared/surfaces.md
---

# Software Architecture Document — autopilot-setup

<!-- 12 Arc42 sections. Empty section → <!-- N/A: <one-line reason> -->. -->
<!-- C4 Context (L1) lives inline in §3. C4 Container (L2) lives inline in §5. -->
<!-- Numbers in §10 come VERBATIM from spec.md §6 NFR — no inventing, no rounding. -->

## 1. Introduction and goals

**Intent.** A Seller prepares a Shop for Autopilot in one place in dashboard settings: a Shop-level Autopilot switch, plus an optional Stock Sheet link and an optional Terms Doc link, each checked when it is saved and shown with its Link status. The slice also fixes the rule for where the bot may speak — Autopilot on, the Shop's Instagram account connected, and the conversation not paused — and owns how a message is recorded as bot-written and how a pause and its reason are recorded, so that roadmap steps 2 and 3 only start setting them. The dashboard shows the AI label on bot-written messages and the pause icon with its reason on Paused conversations. The whole slice stays hidden from Sellers until the bot can answer (roadmap step 2).

**Top-3 quality goals (1-liners; full scenarios in §10):**

1. **Accuracy of the bot-may-speak rule** — once «off» is confirmed, 0 of N conversations count as active for the bot; switching Autopilot never clears a pause.
2. **Security of the server-side link check and of Shop isolation** — the system reads only Google Docs and Google Sheets addresses, never another Shop's settings, and never lets a Shop outside early access turn Autopilot on.
3. **Responsiveness of settings and chat markers** — p95 ≤ 5 s for a save that checks a link, ≤ 1 s without a link change, and AI label / pause icon appearing ≤ 2 s after they are recorded.

Availability of the Autopilot settings and chat-history surfaces (99.5% per month) is the fourth goal and gets its own scenario (QG-4) in §10.

**Stakeholders.**

| Role | Interest | Sign-off owner? |
|---|---|---|
| Seller | Turns Autopilot on/off, links the Stock Sheet and Terms Doc, reads Link status, AI labels and pause icons | No |
| Customer | No change in this slice; affected from roadmap step 2, when the bot starts answering | No |
| Owner / PM (Oleksii B) | Admits Shops to early access; owns the open product decisions (spec §8) | No |
| Tech Lead | SAD approval | Yes |
| Security Lead | Security review of the server-side link check (spec §6.1 — required) | Yes |

<!-- Decision overrides (¶4) — populated by the critic resolution loop, empty otherwise. -->

## 2. Constraints

**Technical.**
- TypeScript ^5.6 on Node 22 (`apps/api/Dockerfile`, CI node-version 22); pnpm workspaces + turbo.
- Backend: Fastify ^5 with `@fastify/{sensible,websocket}`, BullMQ ^5.21 over ioredis, zod ^3.23 (`apps/api/package.json`).
- Data: Drizzle ORM ^0.35 + drizzle-kit ^0.26 on PostgreSQL 16; Redis 7 for queues, the `seller:events` pub/sub and caches (`docker-compose.yml`).
- Dashboard: React ^18.3 + Vite ^5.4 + Tailwind ^3.4, deployed to Cloudflare Pages; no router, no store, no component library — state lives in `App.tsx` (`architecture-map.md` §Frontend).
- Architecture convention: route files are Fastify plugins that query `fastify.db` directly (no repository layer); integrations are service classes in `apps/api/src/services/`; API → dashboard realtime goes through `broadcastSellerEvent` + per-Seller WebSockets, with a 5 s polling fallback (`architecture-map.md` §Conventions).

**Organisational.**
- No external deadline (spec §1). Effort budget: 1–2 sprints — an assumption derived from size M (`.size`), not a quoted budget.
- Team: one developer (Oleksii B) working with the SDD agents.
- Before the Autopilot release (with roadmap step 2) the slice is verified on staging only (spec AC-07); staging is the `staging` branch deployed by Coolify to `staging-api.indirect.biz` / `staging-app.indirect.biz` (`docs/staging-and-automation-plan.md`).
- **No new paid or account-bound services** — no Google Cloud project, no paid SaaS monitoring. Reading Google files goes only through Google's public export links, and the uptime monitor (spec §6 availability row) must be self-hosted (e.g. in Coolify) or a free service that needs no payment card. Hidden cost: without an official Google API, telling a native Doc/Sheet from other files relies on parsing the link (§4).

**Conventions.**
- The cited conventions in [`docs/architecture-map.md`](../../architecture-map.md) §Conventions are binding: JWT check via `extractSellerFromRequest`, `@fastify/sensible` reply helpers with Ukrainian user-facing messages, route-local zod schemas, prefixed text IDs (`conv_${sellerId}_${customerIgId}`), schema changes via `packages/db/src/schema.ts` + `pnpm db:generate`.
- Every new dashboard endpoint needs a demo branch in `apps/dashboard/src/api/client.ts` (demo mode, `?demo=true`).
- UI strings are hardcoded Ukrainian, no i18n library; new UI composes the existing Tailwind card pattern (`SettingsView.tsx` Checkbox card :1139).

**Regulatory / external.**
- No new Customer personal data (spec §6.1). New Seller-provided fields — the two links and their Link status — are internal.
- Security review is **required**: the system starts reading Seller-supplied links from its own servers (spec §6.1).
- Google: only files shared «anyone with the link can view» are read, without Google sign-in — so no Google OAuth app verification and no stored access tokens (spec §3 non-goal).
- Meta platform: nothing is sent to Customers in this slice; the bot's self-disclosure (roadmap D3) is decided with roadmap step 2.

## 3. Context and scope

Sellers run their Shop through Instagram Direct inside inDirect; this slice lets them prepare the Shop for the future AI bot (Autopilot) and see, in the existing dashboard chat, what the bot wrote and where it is paused. The only new outside dependency on the request path is Google — the system fetches the Seller's Stock Sheet and Terms Doc through «anyone with the link» sharing to check that they are readable. Customers keep writing through Instagram Direct as today; nothing they see changes in this slice.

<!-- brownfield: architecture-map.md reflects e4bac10; no code changed since (HEAD 3df7bbb touches docs only). Extends the existing api + dashboard containers; schema already has messages.senderType AI_AGENT and conversations.isAutopilotEnabled (default false). -->

**Trust boundary.** Everything a Seller pastes (the two links) is untrusted input: it is parsed and reduced to a Google file id before any outbound request, and the system builds the Google address itself (spec §6.1 SSRF abuse case). Everything fetched from Google is untrusted content: in this slice only its reachability is judged, never its content.

**External systems (in / out):**

| Actor or system | Type | Interaction |
|---|---|---|
| Seller | Person | Turns Autopilot on/off, links the Stock Sheet and Terms Doc, reads Link status, AI labels and pause icons in the dashboard |
| Customer | Person | Writes to the Shop in Instagram Direct (unchanged); their conversations get a pause state and may contain bot-written messages |
| Owner (Oleksii B) | Person | Admits Shops to Autopilot early access by hand (spec §8 default) |
| Google Docs / Google Sheets | System (external) | **New, outbound.** Public export of a file shared «anyone with the link», fetched without sign-in to check the link; no credentials, no Google Cloud project |
| Meta Graph API (Instagram) | System (external) | Existing. Delivers Customer messages by webhook; a deauthorize webhook clears the Shop's Instagram token — the «Instagram disconnected» signal for AC-05b |
| Uptime monitor | System (external) | **New, inbound probe.** Free or self-hosted monitor that checks the Autopilot settings and chat-history surfaces for the 99.5% target (spec §6) |

**C4 Context (L1):**

```mermaid
C4Context
    title autopilot-setup — System Context

    Person(seller, "Seller", "Prepares the Shop for Autopilot, reads AI labels and pauses")
    Person(customer, "Customer", "Writes to the Shop in Instagram Direct")
    Person(owner, "Owner", "Admits Shops to Autopilot early access")

    System(crm, "inDirect CRM", "Dashboard + API: Autopilot settings, Link status, bot-may-speak rule, chat markers")
    System_Ext(google, "Google Docs / Sheets", "Public export of files shared with anyone who has the link")
    System_Ext(meta, "Meta Graph API", "Instagram Direct messages and account deauthorization")
    System_Ext(uptime, "Uptime monitor", "Free or self-hosted availability probe")

    Rel(seller, crm, "Configures Autopilot, reads chats", "HTTPS")
    Rel(customer, meta, "Writes in Direct")
    Rel(meta, crm, "Message and deauthorize webhooks", "HTTPS")
    Rel(owner, crm, "Admits a Shop to early access", "admin script")
    Rel(crm, google, "Fetches a linked file without sign-in", "HTTPS")
    Rel(uptime, crm, "Probes settings and chat-history health", "HTTPS")
```

## 4. Solution strategy

**Target surfaces:** `[backend-service, web-frontend]` — both delivered by extending the existing `api` (Fastify) and `dashboard` (React SPA) containers, not a new service ([ADR-0001](adr/0001-extend-existing-api-and-dashboard.md)). Evidence: the only role is the Seller in the dashboard (spec §4) and `ux-flows.md` lists three existing screens (SCR-01 Settings · Autopilot card, SCR-02 Chat list, SCR-03 Conversation thread).

**UI architecture (web-frontend, inline — no ADR).** Keep the existing SPA: no router, no store, no new component library. The Autopilot card is a new component (`apps/dashboard/src/components/settings/AutopilotCard.tsx`) with its own local state and its own Save, rendered **outside** the single settings `<form>` (`SettingsView.tsx:650`) — HTML forbids a form inside a form, and AC-18 needs independent saves. The AI label and the pause icon are small additions to the existing chat list and `ActiveChat.tsx`, reusing the Tailwind card/pill patterns. Server rendering is not a real alternative (the stack is a Cloudflare-Pages SPA), so this stays inline.

**Top strategic choices (the seeds for ADRs):**

1. **One bot-may-speak rule, computed at decision time** — `canBotSpeak(shop, conversation)` = Autopilot available (rollout stage + admission) ∧ Autopilot on ∧ Instagram connected ∧ conversation not paused, read from the current rows on every decision; nothing «active» is stored ([ADR-0002](adr/0002-evaluate-bot-may-speak-rule-at-decision-time.md)). Serves QG-1: «off» takes effect at one row's commit, new conversations are active by default (AC-03), switching never touches pauses (AC-04), reconnecting Instagram restores the bot (AC-05b).
2. **State lives where the convention puts it** — the pause is one nullable reason on the conversation, replacing the misleading `is_autopilot_enabled` boolean ([ADR-0003](adr/0003-record-pause-as-nullable-reason.md)); Autopilot settings are columns on the `sellers` row, like Checkbox and Monobank ([ADR-0004](adr/0004-store-autopilot-settings-on-sellers-row.md)); bot-written messages use the existing `AI_AGENT` sender type end to end ([ADR-0008](adr/0008-mark-bot-messages-with-ai-agent-sender-type.md)). Serves QG-1 and keeps every read single-table (QG-3).
3. **The server is the only gate** — a rollout stage in env plus a per-Shop admission flag decide whether Autopilot is available; the API refuses changes and omits markers when it is not, and the dashboard renders nothing ([ADR-0005](adr/0005-gate-autopilot-by-rollout-stage-and-shop-admission.md)). Serves QG-2 (early-access bypass) and AC-07.
4. **Untrusted links never reach the network as pasted** — a pasted link is parsed to a Google file id; the system builds the public export address itself and fetches it synchronously, with redirects off, a ~4 s budget and a per-Shop limit of 10 checks per minute ([ADR-0006](adr/0006-check-links-via-public-export-of-parsed-file-id.md)). Serves QG-2 (SSRF) and QG-3 (≤ 5 s).
5. **Independent saves by construction** — the Autopilot card's switch and each link are saved by separate requests on a new route file, leaving `PUT /api/seller/settings` untouched ([ADR-0007](adr/0007-save-each-autopilot-field-with-its-own-request.md)). Serves AC-11, AC-18 and QG-3 (a switch change never waits for Google).

**Live updates (inline — repo default).** AI labels and pause markers reach an open dashboard through the existing `broadcastSellerEvent` → `seller:events` → per-Seller WebSocket path (`NEW_MESSAGE`, `CONVERSATION_UPDATED`), extended with the sender value and the pause reason; no new channel (spec §6 live update ≤ 2 s).

Each tactical decision in later sections should trace to one of these seeds. Tactical decisions that *contradict* a strategic choice are red flags — surface them in §11.

## 5. Building block view

The slice follows the repo's existing layering instead of introducing a new one: in `api`, a Fastify route plugin per resource that checks the JWT, validates with zod and queries `fastify.db` directly, with domain logic and external integrations in service classes under `apps/api/src/services/` (`architecture-map.md` §Conventions). The new logic sits in **new files** so the monoliths (`App.tsx`, `SettingsView.tsx`, `routes/seller.ts`) only gain wiring. In `dashboard`, a new self-contained card component plus small changes to the chat list and thread; API calls go through `api/client.ts` with a demo branch each.

**Internal decomposition** (new = ＋, changed = ～):

```
apps/api/src/
├── routes/autopilot.ts        ＋ card state read + one change request per field (ADR-0007); registered in server.ts
├── services/autopilot.ts      ＋ canBotSpeak + availability (rollout stage × admission) (ADR-0002, ADR-0005)
├── services/google-files.ts   ＋ link parsing → file id + kind; public-export check; per-Shop rate limit (ADR-0006)
├── routes/conversations.ts    ～ history/list expose sender `ai` and the pause reason, only when Autopilot is available (ADR-0005, ADR-0008)
├── queues/meta-worker.ts      ～ stops writing is_autopilot_enabled; new conversations are not paused (ADR-0003)
├── services/events.ts         ～ NEW_MESSAGE / CONVERSATION_UPDATED payloads carry sender + pause reason
├── routes/health.ts           ～ probe for the Autopilot settings + chat-history surfaces (§7)
└── config/env.ts              ～ AUTOPILOT_ROLLOUT (off | early_access | all)
apps/api/scripts/
└── autopilot-admin.ts         ＋ owner's script: admit / revoke a Shop; seed AI_AGENT messages and paused conversations on staging (AC-15..AC-17)
packages/db/
├── src/schema.ts              ～ sellers: Autopilot columns (ADR-0004); conversations: pause reason replaces is_autopilot_enabled (ADR-0003)
└── drizzle/NNNN_*.sql         ＋ one generated migration (data-model stage)
apps/dashboard/src/
├── components/settings/AutopilotCard.tsx  ＋ switch, two link fields, Link status, warnings; own Save, outside the settings <form>
├── components/settings/SettingsView.tsx   ～ renders AutopilotCard when available
├── components/chats/ChatsList.tsx         ～ pause icon with reason («needs a person» visually distinct)
├── components/chats/ActiveChat.tsx        ～ AI label on `ai` messages (Shop side); pause icon in the thread header
├── types.ts                               ～ Message.sender adds 'ai'; Conversation.pauseReason replaces isAutopilotEnabled
└── api/client.ts                          ～ Autopilot calls + demo branches (demo shows Autopilot only at rollout `all`)
```

**C4 Container (L2):**

```mermaid
C4Container
    title autopilot-setup — Containers

    Person(seller, "Seller", "Shop owner in the dashboard")
    Person(owner, "Owner", "Admits Shops to early access")

    Container_Boundary(crm, "inDirect CRM") {
        Container(dashboard, "dashboard", "React 18 + Vite SPA", "Autopilot card, chat list and thread with AI label and pause icon")
        Container(api, "api", "Fastify 5 + TypeScript", "Autopilot routes, canBotSpeak, Google link check, chat history, WebSocket")
    }

    ContainerDb(pg, "PostgreSQL", "Postgres 16 via Drizzle", "sellers Autopilot columns, conversations pause reason, messages AI_AGENT")
    ContainerDb(redis, "Redis", "Redis 7", "seller:events pub/sub, per-Shop link-check counter")
    System_Ext(google, "Google Docs / Sheets", "Public export of shared files")
    System_Ext(meta, "Meta Graph API", "Direct messages and deauthorize webhooks")
    System_Ext(uptime, "Uptime monitor", "Free or self-hosted availability probe")

    Rel(seller, dashboard, "Configures Autopilot, reads chats", "HTTPS")
    Rel(dashboard, api, "Card reads and per-field saves, chat history", "JSON/HTTPS + JWT")
    Rel(api, dashboard, "Pushes message and pause updates", "WebSocket")
    Rel(owner, api, "Runs the admission and seed script", "Coolify shell")
    Rel(api, pg, "Reads and writes settings, pauses, messages", "Drizzle")
    Rel(api, redis, "Publishes events, counts link checks", "ioredis")
    Rel(api, google, "Fetches export of a parsed file id", "HTTPS")
    Rel(meta, api, "Message and deauthorize webhooks", "HTTPS")
    Rel(uptime, api, "Probes settings and chat-history health", "HTTPS")
```

Per `target_surfaces`: `web-frontend` = `dashboard`, `backend-service` = `api`. No worker container in this slice — the link check is synchronous; roadmap step 2 adds the bot's queue worker inside `api` (the `meta-incoming` precedent).

## 6. Runtime view

Design seeds the three critical flows below; the `sequences` stage then covers every §5 AC (spec) with further flows or branches. Participants are the §5 containers and datastores; messages are semantic (endpoints arrive with the `api` stage).

**Critical flow 1: Seller saves a changed file link (AC-09..AC-12, AC-11b, AC-13)**

```mermaid
sequenceDiagram
    actor Seller
    participant Dashboard as dashboard
    participant Api as api
    participant Redis as Redis
    participant Google as Google Docs/Sheets
    participant Db as PostgreSQL
    Seller->>Dashboard: pastes a Terms Doc link and saves the card
    Dashboard->>Api: save Terms Doc link (only the changed field)
    Api->>Api: check JWT, own Shop, Autopilot available
    Api->>Api: parse link to file id and kind
    alt not a native Google Doc (Sheet, Drive file, published link, other host)
        Api-->>Dashboard: wrong kind, this field expects a Google Doc
    else valid Doc id
        Api->>Redis: count one link check for this Shop this minute
        alt limit of 10 reached or Redis unavailable
            Api-->>Dashboard: could not check now, try again in a minute
        else under the limit
            Api->>Google: fetch public export of the file id, no redirects
            alt export returned within the time budget
                Api->>Db: store link, file id and check time
                Api-->>Dashboard: Link status readable with check time
            else redirect to sign-in or access denied
                Api-->>Dashboard: not shared, how to share the file, previous link kept
            else timeout, throttled or Google error
                Api-->>Dashboard: could not check now, previous link kept
            end
        end
    end
    Dashboard-->>Seller: shows the result next to the Terms Doc field only
```

Saving other fields without changing a link sends no link request, so no check runs (AC-13); the switch and the other link are separate requests and are unaffected by this flow's failures (AC-11, AC-18).

**Critical flow 2: Seller switches Autopilot, and the rule follows (AC-01, AC-02, AC-04, AC-05, AC-05b, §6 Accuracy)**

```mermaid
sequenceDiagram
    actor Seller
    participant Dashboard as dashboard
    participant Api as api
    participant Db as PostgreSQL
    Seller->>Dashboard: turns Autopilot on
    Dashboard->>Api: save Autopilot switch
    Api->>Db: read Shop row (availability, Instagram token)
    alt Autopilot not available for this Shop
        Api-->>Dashboard: denied, nothing revealed
    else Instagram not connected
        Api-->>Dashboard: refused, connect Instagram first
    else allowed
        Api->>Db: set Autopilot on for the Shop row only
        Api-->>Dashboard: on, plus a warning per missing file
    end
    Dashboard-->>Seller: card shows the new state
    Note over Api,Db: canBotSpeak reads the Shop row and the conversation row at decision time
    Note over Api,Db: pauses are never written by the switch, so they survive off and on
```

Turning Autopilot off is the same path writing «off»: from that commit `canBotSpeak` is false for every conversation of the Shop. If Meta's deauthorize webhook later clears the Shop's Instagram token, Autopilot stays on but `canBotSpeak` is false and the card warns that the bot is silent; reconnecting restores it with no write to the switch (AC-05b).

**Critical flow 3: a bot-written message or a pause reaches an open dashboard (AC-15..AC-17, §6 live update)**

```mermaid
sequenceDiagram
    actor Seller
    participant Dashboard as dashboard
    participant Api as api
    participant Db as PostgreSQL
    participant Redis as Redis
    Api->>Db: record an AI_AGENT message or set a pause reason
    Api->>Redis: publish new message or conversation updated event for the Shop
    Redis-->>Api: event delivered to the process holding the Shop's sockets
    alt Autopilot available for this Shop
        Api-->>Dashboard: event with sender ai or the pause reason
        Dashboard-->>Seller: AI label on the Shop side, or pause icon in list and thread
    else not available
        Api-->>Dashboard: event without Autopilot fields
        Dashboard-->>Seller: no AI label, no pause icon
    end
    opt WebSocket down
        Dashboard->>Api: polls chat list and history every 5 s
    end
```

In this slice the writer in step 1 of flow 3 is the owner's seed script on staging; from roadmap steps 2 and 3 it is the bot and the takeover. The 5 s polling fallback cannot meet the ≤ 2 s live-update target and is outside it (§10 QG-3).

**Flows added by `sequences`.** The flows below complete the AC coverage of the three critical flows above. They use generic participants only — `<user>` (the Seller, or the Owner where named), `<ui>` (the dashboard), `<service>` (the API), `<data-store>`, `<external-system>` (Google or Meta, named in the precondition), `<message-bus>` — and are ordered by spec §4 user story. Every `persists …` note is an input for `data-model` indexes.

### US-01 — Seller opens the Autopilot card

```mermaid
sequenceDiagram
    autonumber
    actor U as <user>
    participant UI as <ui>
    participant S as <service>
    participant D as <data-store>

    Note over U,UI: Precondition: Seller signed in, opens Settings (SCR-01)
    UI->>S: ask for the Autopilot card state, no Shop id sent
    S->>S: check the session and resolve the Shop from it
    alt session missing or invalid
        S-->>UI: not signed in
        UI-->>U: sign-in screen, no card
    else signed in
        S->>S: read the rollout stage from config
        S->>D: read the signed-in Shop row (admission, switch, both links with Link status, Instagram connection)
        D-->>S: Shop row
        alt Autopilot not available (stage off, or early access and Shop not admitted)
            S-->>UI: not available, no Autopilot fields
            UI-->>U: Settings without the Autopilot card
        else available
            S-->>UI: switch, each file as readable with check time or not linked, Instagram connected flag
            UI-->>U: card with switch and both Link statuses
            opt Autopilot on and a file not linked
                UI-->>U: warning per missing file, its questions go to a person
            end
            opt Autopilot on and Instagram disconnected
                UI-->>U: warning, Instagram disconnected and the bot is silent
            end
        end
    end
    Note over U,S: Postcondition: nothing written, only the signed-in Shop's own row was read
```

### US-01 — Instagram is disconnected and reconnected

```mermaid
sequenceDiagram
    autonumber
    participant X as <external-system>
    participant S as <service>
    participant D as <data-store>
    actor U as <user>
    participant UI as <ui>

    Note over X,S: Trigger: Meta calls the deauthorize callback for the Shop's Instagram account
    X->>S: deauthorize callback with a signed request
    S->>S: verify the signature and read the account id
    alt signature invalid or no account id
        S-->>X: acknowledged, nothing changed
    else valid
        S->>S: idempotency key = account id, clearing an already cleared connection is a no-op
        S->>D: clear the Shop's Instagram connection, Autopilot switch untouched
        Note over S,D: persists Shop Instagram connection cleared, looked up by account id
        S-->>X: acknowledged
    end
    Note over X,S: a failed write is not acknowledged and Meta retries with its own backoff
    alt Meta retries exhausted
        Note over X,S: dead-letter: the event is lost and the connection stays set until a later platform call fails (flagged)
    end
    Note over S,D: from this commit canBotSpeak is false for every conversation of the Shop
    U->>UI: opens Settings
    UI->>S: ask for the card state
    S-->>UI: Autopilot on, Instagram disconnected
    UI-->>U: warning, Instagram disconnected and the bot is silent
    U->>UI: reconnects Instagram through the existing sign-in flow
    UI->>S: complete the Instagram connection
    S->>D: store the new connection for the Shop, Autopilot switch untouched
    Note over S,D: persists Shop Instagram connection
    S-->>UI: connected
    UI-->>U: card without the warning, the bot may speak again
```

### US-01 — Customer message creates or updates a conversation, never paused

```mermaid
sequenceDiagram
    autonumber
    participant X as <external-system>
    participant S as <service>
    participant B as <message-bus>
    participant D as <data-store>

    Note over X,S: Trigger: a Customer writes to the Shop in Direct and Meta sends a message webhook
    X->>S: message webhook
    S->>B: enqueue the incoming message
    S-->>X: acknowledged
    B->>S: deliver the incoming message to the worker
    S->>D: look up the message by its platform message id
    alt message already stored
        S->>S: idempotency key = platform message id, skip the duplicate delivery
    else new message
        S->>D: find the conversation of this Shop and Customer
        alt no conversation yet
            S->>D: create the conversation with no pause reason
            Note over S,D: persists conversation (Shop, Customer) with pause reason empty
        else existing conversation
            S->>D: update last message and unread count, pause reason untouched
            Note over S,D: persists conversation last message, the pause reason is never written here
        end
        S->>D: store the Customer message
        Note over S,D: persists message keyed by platform message id
    end
    Note over S,B: retry 3 times with exponential backoff on failure
    alt exhausted retries
        B->>B: keep the job in the failed set
        Note over S,B: dead-letter after 3 failed attempts, kept for inspection
    end
    Note over S,D: Postcondition: a new or never-paused conversation counts as active for the bot, and every conversation existing at release starts not paused
```

### US-01 — The bot-may-speak decision

```mermaid
sequenceDiagram
    autonumber
    participant C as <client>
    participant S as <service>
    participant D as <data-store>

    Note over C,S: Precondition: a caller needs to know whether the bot may speak in one conversation (the bot from roadmap step 2, automated tests in this slice)
    C->>S: may the bot speak in this conversation of this Shop
    S->>S: read the rollout stage from config
    S->>D: read the Shop row (admission, Autopilot switch, Instagram connection)
    D-->>S: Shop row
    S->>D: read the conversation row by its id, scoped to the Shop
    D-->>S: conversation with its pause reason
    alt Autopilot not available for the Shop
        S-->>C: no, not available
    else Autopilot off
        S-->>C: no, Autopilot off
    else Instagram disconnected
        S-->>C: no, Instagram disconnected
    else conversation paused with reason seller or needs a person
        S-->>C: no, paused with its reason
    else none of the above
        S-->>C: yes
    end
    Note over S,D: Postcondition: nothing is written and nothing active is stored, so off takes effect at the commit of one Shop row and switching never touches a pause
```

### US-03 — Seller saves a Stock Sheet link

```mermaid
sequenceDiagram
    autonumber
    actor U as <user>
    participant UI as <ui>
    participant S as <service>
    participant K as <data-store> counter
    participant X as <external-system>
    participant D as <data-store>

    Note over U,UI: Precondition: Autopilot available, card open (SCR-01), Google is the external system
    U->>UI: pastes a Stock Sheet link and saves the card
    alt Stock Sheet field unchanged
        UI-->>U: no link request sent, Link status and check time unchanged
    else field changed
        UI->>S: save the Stock Sheet link, only this field
        S->>S: check session, own Shop, Autopilot available
        S->>S: parse the link to a file id and kind, a link to one tab still counts as the Sheet
        alt not a native Google Sheet (a Doc, an uploaded Drive file, a published link, another address)
            S-->>UI: wrong kind, this field expects a Google Sheet, no outbound request made
        else valid Sheet id
            S->>K: count one link check for this Shop this minute
            alt 10 checks already used this minute, or counter unavailable
                S-->>UI: could not check now, try again in a minute
            else under the limit
                S->>X: fetch the public export of the file id, no redirects, within the time budget
                alt export returned in time
                    S->>D: store link, file id, Link status readable and check time
                    Note over S,D: persists Shop Stock Sheet link, file id and last check time
                    S-->>UI: Link status readable with the check time
                else sign-in redirect or access denied
                    S-->>UI: not shared, how to share the file, previous link kept
                else timeout, throttled or Google error
                    S-->>UI: could not check now, previous link kept
                end
            end
        end
        UI-->>U: result next to the Stock Sheet field only, switch and Terms Doc untouched
    end
    Note over U,S: Postcondition: the field holds the new readable link or exactly its previous link and Link status
```

### US-04 — Seller removes a file link

```mermaid
sequenceDiagram
    autonumber
    actor U as <user>
    participant UI as <ui>
    participant S as <service>
    participant D as <data-store>

    Note over U,UI: Precondition: Autopilot available, the Terms Doc or Stock Sheet field holds a link
    U->>UI: clears the field and saves
    UI->>S: remove this file link, only this field
    S->>S: check session, own Shop, Autopilot available
    alt Autopilot not available
        S-->>UI: denied, nothing revealed
    else available
        S->>D: clear link, file id and check time of that field only
        Note over S,D: persists Shop file link cleared, switch untouched
        D-->>S: Shop row
        S-->>UI: Link status not linked, Autopilot unchanged
        opt Autopilot on
            UI-->>U: warning for the now missing file, its questions go to a person
        end
    end
    Note over U,S: Postcondition: no outbound check, no link-check count, the switch is as before
```

### US-05, US-06 — Seller opens the chat list and a conversation

```mermaid
sequenceDiagram
    autonumber
    actor U as <user>
    participant UI as <ui>
    participant S as <service>
    participant D as <data-store>

    Note over U,UI: Precondition: Seller signed in, opens Chats (SCR-02)
    UI->>S: list the Shop's conversations
    S->>D: read the Shop row (admission) and the Shop's conversations with their pause reason
    D-->>S: conversations
    alt Autopilot available
        S-->>UI: conversations with their pause reason
        UI-->>U: pause icon with reason, needs a person distinct from seller, the same while Autopilot is off
    else not available
        S-->>UI: conversations without a pause reason
        UI-->>U: no pause icons
    end
    U->>UI: opens a conversation (SCR-03)
    UI->>S: load the conversation's history
    S->>D: read the conversation scoped to the Shop and its messages with sender type, in time order
    D-->>S: conversation and messages
    alt conversation not of this Shop
        S-->>UI: not found, nothing revealed
    else Autopilot available
        S-->>UI: messages with sender customer, seller or ai, plus the pause reason
        UI-->>U: ai messages on the Shop side with the AI label, Seller messages without it, pause icon in the header
    else not available
        S-->>UI: bot messages as Shop side without the ai sender, no pause reason
        UI-->>U: no AI label, no pause icon
    end
    Note over U,S: Postcondition: read only, live arrivals follow critical flow 3, demo mode shows the markers only at stage all
```

### US-05, US-06 — Owner admits a Shop and seeds staging

```mermaid
sequenceDiagram
    autonumber
    actor O as <user> Owner
    participant C as <client> admin script
    participant D as <data-store>
    participant B as <message-bus>

    Note over O,C: Precondition: the Owner has a shell on the API deployment, rollout stage early_access
    O->>C: admit a Shop by its id
    C->>D: look up the Shop row
    alt Shop not found
        C-->>O: no such Shop, nothing changed
    else found
        C->>D: set the Shop's admission flag
        Note over C,D: persists Shop admission, read on every availability check
        C-->>O: admitted
    end
    opt revoke a Shop
        O->>C: revoke the Shop
        C->>D: clear the admission flag, switch and links kept
        Note over C,D: persists Shop admission cleared
        C-->>O: revoked, Autopilot hidden and canBotSpeak false for the Shop
    end
    opt seed records for the Shop
        O->>C: seed bot-written messages and paused conversations
        alt environment is not staging
            C-->>O: refused, seeding runs on staging only
        else staging
            C->>D: insert messages with sender ai, and conversations paused with reason seller and needs a person
            Note over C,D: persists messages with sender ai, conversation pause reason and paused time
            C->>B: publish new message and conversation updated events for the Shop
            C-->>O: seeded, markers reach an open dashboard by critical flow 3
        end
    end
    Note over O,C: Postcondition: only admitted Shops see Autopilot at stage early_access, seeded records exist only on staging
```

**Coverage.** CF1–CF3 are the critical flows 1–3 above; the other names are the `###` flows.

| User story | Flows |
|---|---|
| US-01 | CF2 · Opens the Autopilot card · Instagram disconnected and reconnected · Customer message creates or updates a conversation · Bot-may-speak decision |
| US-02 | CF1 |
| US-03 | Saves a Stock Sheet link |
| US-04 | Opens the Autopilot card · Removes a file link · CF1 (AC-13 note) · Saves a Stock Sheet link (unchanged-field branch) |
| US-05 | CF3 · Opens the chat list and a conversation · Owner admits a Shop and seeds staging |
| US-06 | CF3 · Opens the chat list and a conversation · Owner admits a Shop and seeds staging |

| AC | Shown by |
|---|---|
| AC-01 | CF2 «allowed» branch · Bot-may-speak «yes» |
| AC-02 | CF2 (off path, prose) · Bot-may-speak «Autopilot off» branch |
| AC-03 | Customer message creates or updates a conversation · Bot-may-speak |
| AC-04 | CF2 notes · Bot-may-speak «paused» branch · Chat list (icons while Autopilot is off) |
| AC-05 | CF2 «Instagram not connected» branch |
| AC-05b | Instagram disconnected and reconnected · Opens the Autopilot card (warning) · Bot-may-speak «Instagram disconnected» branch |
| AC-06 | Opens the Autopilot card (no Shop id sent) · Chat list «conversation not of this Shop» branch · §8 Authorization |
| AC-07 | CF2 and CF3 «not available» branches · Opens the Autopilot card · Removes a file link · Chat list · Owner revoke |
| AC-08 | Opens the Autopilot card (warning per missing file) · Removes a file link · CF2 (warning per missing file) |
| AC-09 | CF1 |
| AC-10 | Saves a Stock Sheet link |
| AC-11 | CF1 · Saves a Stock Sheet link «not shared» branch |
| AC-11b | CF1 · Saves a Stock Sheet link «limit» and «could not check» branches |
| AC-12 | CF1 · Saves a Stock Sheet link «wrong kind» branch |
| AC-13 | CF1 note · Saves a Stock Sheet link «field unchanged» branch |
| AC-14 | Removes a file link |
| AC-15 | Chat list and conversation · CF3 · Owner seed |
| AC-16 | Chat list and conversation · CF3 |
| AC-17 | Chat list and conversation · CF3 |
| AC-18 | N/A as a runtime flow: independence holds by construction (ADR-0007), since every Autopilot field is its own request on its own route and the other cards keep their existing save; see the note under CF1 and the «only this field» steps |

**Flagged by `sequences` (flag only, no ADR written):**
- **Lost deauthorize event.** Meta's deauthorize callback has no dead-letter on our side: if every retry fails, the Instagram connection stays set and `canBotSpeak` can say yes for a revoked account. Design to decide (before roadmap step 2) whether a Graph «invalid token» error should also count as disconnected.
- **Worker updates the conversation before its duplicate check.** `meta-worker.ts:166-212` updates the conversation (unread count +1) before checking the message id, so a redelivery double-counts. The flow above draws the check first. Decide in `tasks` whether to reorder while the worker is touched for ADR-0003.
- **Index hints for `data-model`:** the deauthorize lookup reads `sellers` by Instagram account id; the chat list reads `conversations` by Shop; history reads `messages` by conversation in time order. All other reads and writes go by primary key. No pause-reason index is needed, because sorting and filtering by pause are out of scope (AC-17).
- No new participants: `<message-bus>` is the existing queue and `seller:events` pub/sub, the counter `<data-store>` is the Redis link-check counter, and the admin `<client>` is `autopilot-admin.ts` — all already in §5.

## 7. Deployment view

No new deployment unit. The slice ships inside the existing units: the `api` container on the Hetzner VPS under Coolify (`staging-api.indirect.biz` / `api.indirect.biz`, one instance each, migrations applied on boot by `apps/api/src/index.ts:7`) and the `dashboard` on Cloudflare Pages (`staging-app.indirect.biz` / `app.indirect.biz`). Postgres 16 and Redis 7 are the existing Coolify resources. The only new network path is outbound HTTPS from the `api` container to `docs.google.com` (ADR-0006).

**Configuration per environment:**

| Setting | Where | staging | production (until step 2) |
|---|---|---|---|
| `AUTOPILOT_ROLLOUT` (`off` \| `early_access` \| `all`) | Coolify env of `api` | `early_access` | `off` |
| Dashboard demo flag (Autopilot visible in demo mode) | Cloudflare Pages build variable | off | off (on only when the stage is `all`) |
| Shop admission | `sellers` admission column via `apps/api/scripts/autopilot-admin.ts` (Coolify shell) | test Shops | none |

Changing the stage is an `api` restart in Coolify; it is also the kill switch (ADR-0005).

**Monitoring:**
- **Metrics (from logs):** one structured log line per link check with Shop id, field, outcome (`readable` / `not_shared` / `cannot_check` / `wrong_kind`), whether it was the first check of that field, and duration — the source for the spec §7 KPI «link readable on the first try» and for the §6 latency rows (the spec measures them from the API request log).
- **Availability:** a new probe `/api/health/autopilot` reads the Autopilot settings and chat-history paths (`sellers`, `conversations`, `messages`) with a trivial query and returns only ok/fail — no Shop data. Which monitor polls it is an open decision (§11, owner Oleksii B, before the Autopilot release with roadmap step 2).
- **Alerts:** none beyond the uptime monitor's own notification; the project has no alerting stack, and the slice adds none.
- **Tracing:** none (not in the repo); request ids from the Fastify logger correlate a save with its link-check log line.

**Scaling thresholds:**
- Link checks are bounded by the spec's 10 per minute per Shop and the small early-access group; one `api` instance is sufficient for this slice.
- The first expected limit is Google throttling the unauthenticated export (`429`, surfaced as «could not check now»); if `cannot_check` exceeds a few percent of checks over a week, revisit ADR-0006 (Drive API needs the Google Cloud project §2 now excludes).
- `canBotSpeak` adds one indexed primary-key read per bot decision; no threshold in this slice (no bot traffic until step 2).

## 8. Crosscutting concepts

Repo defaults are inherited unchanged; the rows marked **feature** are specific to this slice.

| Concept | Convention | Where defined |
|---|---|---|
| Logging | Fastify (pino) logger in routes; services use `console.*` with a tag (`[Autopilot]`, `[GoogleFiles]`). **Feature:** one structured line per link check (Shop id, field, outcome, first-check flag, duration); never log fetched file content | `architecture-map.md` §Conventions · here |
| Authentication | Seller JWT (HMAC-SHA256, `APP_SECRET`) checked by `extractSellerFromRequest` in each handler; `reply.unauthorized` on failure | `apps/api/src/utils/jwt.ts:24-45` |
| Authorization | **Feature:** no Autopilot request carries a Shop id — every read and write targets the signed-in Seller's own `sellers` row, so another Shop's settings or links cannot be addressed at all (AC-06, spec §6.1 cross-tenant) | here |
| Availability gate | **Feature:** `available` = stage `all`, or stage `early_access` and the Shop admitted (ADR-0005). Every Autopilot change is refused when false; chat history and events then omit the `ai` sender and the pause reason (bot messages render on the Shop side without a label) and the dashboard renders no Autopilot UI (AC-07). `canBotSpeak` includes it (ADR-0002) | here |
| Error handling | `@fastify/sensible` reply helpers, Ukrainian user-facing messages, no global error handler. **Feature:** each Autopilot field error carries a machine code next to the message — `wrong_kind` (AC-12), `not_shared` (AC-11), `cannot_check` (AC-11b), `instagram_disconnected` (AC-05), `not_available` (AC-07) — so the card shows the right text next to the right field | `architecture-map.md` §Conventions · here |
| Validation | Route-local zod schemas. **Feature:** link parsing (host `docs.google.com`, path `/document/d/<id>` or `/spreadsheets/d/<id>`, optional `#gid=` tab; reject `/d/e/…` and `drive.google.com/file/…`) lives in `services/google-files.ts` and runs before any outbound request | `apps/api/src/routes/conversations.ts:9-16` · ADR-0006 |
| Outbound fetch (SSRF) | **Feature:** the fetched address is always built by the system from a parsed id; fixed host, redirects disabled, ~4 s timeout, only the first kilobytes read, no cookies or credentials sent | ADR-0006 |
| Rate limiting | **Feature:** 10 link checks per minute per Shop (spec §6.1); a Redis counter keyed by Shop and minute with a 60 s expiry; changing both links counts two. Fails closed — Redis unavailable ⇒ «could not check now» | here · ADR-0006 |
| ID strategy | Prefixed template-string text IDs; no new entity ids in this slice (new columns on existing rows). Seeded messages use the existing `msg_` prefix | `architecture-map.md` §Conventions |
| Internationalisation | Single language: Ukrainian strings hardcoded in components; sharing instructions and file warnings are Ukrainian copy | `apps/dashboard/index.html:2` |
| Events | Existing `broadcastSellerEvent` on `seller:events` + per-Seller WebSocket. **Feature:** `NEW_MESSAGE` carries the sender (`ai` when bot-written and available), `CONVERSATION_UPDATED` carries the pause reason; no new event types | `apps/api/src/services/events.ts` |
| Demo mode | Every new dashboard call has a demo branch in `client.ts`; Autopilot UI appears in demo only behind the dashboard demo flag (stage `all`) | `apps/dashboard/src/api/client.ts:757-797` |
| Privacy | **Feature:** the card tells the Seller that anyone with the link can open the file and that it should hold only stock, prices and terms (spec §6.1 data-leak abuse case); file content is not stored | here |
| Observability | No tracing in the repo; Fastify request ids correlate a save with its link-check log line; availability probe `/api/health/autopilot` (§7) | §7 |

## 9. Architecture decisions

| # | Title | Status | Section |
|---|---|---|---|
| 0001 | Extend the existing api and dashboard for autopilot-setup | Accepted | §4 |
| 0002 | Evaluate the bot-may-speak rule at decision time | Accepted | §4 |
| 0003 | Record a pause as a nullable reason on the conversation | Accepted | §4 |
| 0004 | Store Autopilot settings as columns on the sellers row | Accepted | §4 |
| 0005 | Gate Autopilot by a rollout stage and per-Shop admission, enforced by the API | Accepted | §4 |
| 0006 | Check Google links by fetching the public export of a parsed file id | Accepted | §4 |
| 0007 | Save each Autopilot field with its own request | Accepted | §4 |
| 0008 | Mark bot-written messages with the AI_AGENT sender type end to end | Accepted | §4 |

ADR files live under `docs/features/autopilot-setup/adr/NNNN-<title>.md`.

## 10. Quality requirements

Each §1 goal expanded into a full scenario. Numbers are quoted verbatim from spec §6 / §6.1. With ADR-0007, «settings saves» in the spec's measurement column are the Autopilot card's per-field save requests.

**QG-1. Accuracy of the bot-may-speak rule**
- **When:** a Shop with N conversations (some never paused, some paused with «seller» or «needs a person», including one created just before the switch) has Autopilot switched off, and later on again; separately, its Instagram token is cleared and restored.
- **Then:** «0 of N conversations count as active for the bot once "off" is confirmed» (spec §6 Accuracy); after «on», every non-paused conversation is active and the paused ones keep the same reasons (AC-04); with Instagram disconnected, `canBotSpeak` is false for all N and true again after reconnecting without touching the switch (AC-05b); every conversation existing at release starts as not paused (AC-03).
- **How verify:** automated test over a Shop with N conversations calling `canBotSpeak` for each after the «off» write commits (spec §6 measurement); a migration test asserting no conversation is paused after the `is_autopilot_enabled` drop; from roadmap step 2, also an audit of bot-written messages against the time Autopilot was switched off (spec §6).

**QG-2. Security of the server-side link check and of Shop isolation**
- **When:** a Seller pastes a non-Google or internal address (e.g. `http://169.254.169.254/…`, `https://docs.google.com.evil.example/…`, `https://docs.google.com@evil.example/…`), requests another Shop's Autopilot settings, sends an Autopilot change while the Shop is outside early access, or saves links repeatedly.
- **Then:** the address is «refused before the system makes any request, with the same explanation as a wrong kind of link» (spec §6.1); another Shop's settings are «denied, without revealing whether that Shop has Autopilot or any files» (spec §6.1); a Shop outside early access sending the change directly is «denied» (spec §6.1); «at most 10 link checks per minute per Shop; above that the Seller is asked to wait» (spec §6.1).
- **How verify:** unit tests of the link parser over an SSRF corpus asserting the outbound fetcher is never called; route tests for cross-tenant access (no Shop id is addressable) and the early-access bypass with `AUTOPILOT_ROLLOUT=off` and `early_access` + non-admitted Shop; a rate-limit test where the 11th check in a minute returns `cannot_check` without an outbound request; the required security review (spec §6.1) signs off before release.

**QG-3. Responsiveness of settings and chat markers**
- **When:** a Seller saves a changed Stock Sheet or Terms Doc link; saves the Autopilot switch without a link change; or a bot-written message or pause is recorded while the dashboard is open.
- **Then:** «Latency p95 — saving a changed Stock Sheet or Terms Doc link, check included: ≤ 5 s»; «Latency p95 — saving settings without a link change: ≤ 1 s»; «Live update — AI label or pause icon appearing in an open dashboard: ≤ 2 s after the message or pause is recorded» (spec §6).
- **How verify:** p95 from the API request log for the Autopilot field saves, split by link change vs none (spec §6 measurement); the link check's ~4 s fetch budget is asserted by a unit test with a stalled fake Google; an e2e test on staging that records a seeded AI message and a pause and asserts the marker appears within 2 s over the WebSocket (spec §6 measurement). The 5 s polling fallback is outside this target.

**QG-4. Availability of the Autopilot settings and chat-history surfaces**
- **When:** any month after the Autopilot release (with roadmap step 2).
- **Then:** «Availability — reading Autopilot settings and loading chat history in the dashboard: 99.5% per month, counted from the Autopilot release (with roadmap step 2)» (spec §6).
- **How verify:** an «external uptime monitor on those two surfaces, monthly SLO window» (spec §6) polling `/api/health/autopilot` (§7); which monitor is an open decision (§11, owner Oleksii B, before the step-2 release).

## 11. Risks and technical debt

<!-- Severity literals: Low / Medium / High for regular risks; "Open question" for rows created by
     a Save-as-OQ resolution during the Socratic walk (see references/socratic.md). -->

| Risk / debt | Severity | Mitigation | Owner |
|---|---|---|---|
| R1. Google's unauthenticated export is not a documented API: the status codes mapped in ADR-0006 may differ, change, or be throttled | Medium | Spike before `/sdd:tasks`: check a shared Doc, a shared Sheet, a private file and a deleted file against the export endpoint and record the real responses; `cannot_check` share in the link-check log (§7) as the early-warning signal | Oleksii B |
| R2. An uploaded Excel/Word file opened in Google Sheets/Docs also has a `/spreadsheets/d/<id>` or `/document/d/<id>` address, so AC-12 («a Drive link to an uploaded Excel or Word file … does not» count) may not hold, or such a file may get the wrong (sharing) explanation | Medium | Same spike: export an uploaded `.xlsx`/`.docx` by id; if it cannot be told apart from a native file, record it as accepted debt and amend the AC-12 copy with the owner | Oleksii B |
| R3. Echo de-duplication matches only recent `SELLER` messages (`meta-worker.ts:222-267`); when roadmap step 2 sends bot replies through Direct, their echoes would be stored again as `SELLER` (ADR-0008) | High (for step 2; no sends in this slice) | Step 2 extends de-duplication to `AI_AGENT` and matches by Meta message id before sending is enabled | Oleksii B (step 2 spec) |
| R4. Schema drift: `plugins/db.ts:15-34` runs ad-hoc DDL at boot and a failed `runMigrations` is only a warning (`apps/api/src/index.ts:8-10`), so the drop of `is_autopilot_enabled` (ADR-0003) could silently not apply | Medium | Verify on staging that the generated migration applied and that no boot DDL re-creates the column; `data-model` checks `db.ts` for the touched tables | Oleksii B |
| R5. A long LLM generation in step 2 that started before «off» could still send one reply after it (ADR-0002) | Medium (for step 2) | Step 2 calls `canBotSpeak` again immediately before sending; the §6 Accuracy audit of bot messages against the off time catches leaks | Oleksii B (step 2 spec) |
| R6. A Seller keeps Customer personal data in a file shared «anyone with the link» (spec §6.1 data-leak abuse case) — a product risk the system cannot prevent | Medium | Card copy warns that anyone with the link can open the file and that it should hold only stock, prices and terms; file content is never stored (§8) | Oleksii B |
| R7. Redis errors are only logged and the offline queue is off (`plugins/redis.ts:16`): during a Redis outage link checks answer «could not check now» (fail closed) and live updates fall back to 5 s polling | Low | Accepted; Redis health is part of `/api/health` today; the link-check log shows the outage as `cannot_check` | Oleksii B |
| R8. Meta webhook signatures are skipped without `META_APP_SECRET` (`webhooks.ts:42-45`): a forged deauthorize webhook could clear a Shop's Instagram token and silence the bot (AC-05b path) | Low (inherited) | Ensure `META_APP_SECRET` is set on staging and production before the Autopilot release; existing tech-debt, not fixed here | Oleksii B |
| R9. Spec §8 «Which Shops get Autopilot early access, and who admits them?» was due before this design; the design assumes its default (the owner admits Shops by hand via `autopilot-admin.ts`) | Low | If the answer changes (e.g. self-service sign-up or the paid subscription), only the admission input of `available` changes (ADR-0005); close the spec §8 item | Oleksii B |
| Open architectural decision: which uptime monitor measures the 99.5% availability target | Open question | Resolve before the Autopilot release with roadmap step 2; free external monitor vs self-hosted in Coolify — a monitor on the same VPS cannot see a VPS outage, while §2 forbids paid or card-bound services | Oleksii B |

**Accepted debt (acceptable in v1, plan to fix later):**
- No pause history — only the current reason and `paused_at` (ADR-0003); roadmap step 3 may add history.
- `sellers` grows to ~30 columns with two repeated file blocks (ADR-0004); revisit if later Autopilot steps add more.
- Link status shows the last check only; no background re-check (spec §3 non-goal).
- Changing the rollout stage needs an `api` restart; the demo flag needs a Pages rebuild (ADR-0005).
- The 5 s polling fallback cannot meet the ≤ 2 s live-update target (§6 flow 3).
- `App.tsx` / `SettingsView.tsx` / `routes/conversations.ts` still gain wiring code; splitting the remaining settings cards is a separate roadmap step (spec §1).

## 12. Glossary

Canonical definitions live in [`CONTEXT.md`](../../../CONTEXT.md) `## Glossary`; the entries below repeat them for the reader and add the design-only terms.

| Term | Meaning |
|---|---|
| Autopilot | The Shop-level setting that lets the AI bot answer Customers in every conversation that is not paused. NOT a Paused conversation. (CONTEXT) |
| AI label | The visible marker on a chat message showing that the bot, not the Seller, wrote it; stored as `messages.sender_type = AI_AGENT` (ADR-0008). NOT the pause icon. (CONTEXT) |
| Paused conversation | A conversation in which the bot stays silent although Autopilot is on; reason «seller» or «needs a person», stored as the conversation's pause reason (ADR-0003). NOT Autopilot off. (CONTEXT) |
| Link status | Result and time of the last attempt to read the Stock Sheet or Terms Doc: «readable» or «not linked». NOT a guarantee the file is readable right now. (CONTEXT) |
| Stock Sheet | The Seller's Google Sheet, in any layout, from which the bot only reads availability and prices. (CONTEXT) |
| Terms Doc | The Seller's Google Doc with delivery and refund terms that the bot reads. NOT inDirect's own terms of use. (CONTEXT) |
| Shop | An Instagram business account connected to inDirect; one `sellers` row; settings apply per Shop. (CONTEXT) |
| Seller / Customer | The Shop's owner or operator in the dashboard / the person writing to the Shop in Instagram Direct. (CONTEXT) |
| bot-may-speak rule (`canBotSpeak`) | Design term: the bot may speak in a conversation only if Autopilot is available for the Shop, Autopilot is on, the Instagram account is connected and the conversation is not paused — computed at decision time (ADR-0002). *Not yet in CONTEXT.md — candidate for `/sdd:glossary`.* |
| Rollout stage | Design term: `AUTOPILOT_ROLLOUT` = `off` / `early_access` / `all`, per environment (ADR-0005). |
| Early access (admission) | Design term: a per-Shop flag the owner sets by script; with stage `early_access` only admitted Shops may use Autopilot (ADR-0005). *Candidate for `/sdd:glossary`.* |
| Available (Autopilot available) | Design term: stage `all`, or stage `early_access` and the Shop admitted; gates every Autopilot request and marker (ADR-0005, §8). |
| Link check | Design term: the synchronous fetch of a file's public export by its parsed id when a link is added or changed (ADR-0006). |
