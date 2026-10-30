---
status: current
mode: current            # current (brownfield scan) | greenfield-bootstrap (target foundation)
updated_at: "2026-10-30"
reflects_commit: "e4bac10"
# machine-readable keys — filled by survey from the explorer's findings; "" = unknown, NEVER guessed.
# implement's command-detection cascade reads test_cmd/lint_cmd right after the settings override.
language: "typescript 5.6 / node 22"
build_cmd: "pnpm build"
test_cmd: "pnpm test"
lint_cmd: ""
migration_tool: "drizzle-kit"
frontend: "react 18 + vite 5 + tailwind 3"
---

# Architecture map — crm (inDirect: Social Direct CRM & Fast-Checkout)

> The **current** architecture (what exists today), produced by `survey` and read by
> specify / design / data-model / implement. Refresh with `survey` when the repo drifts past
> `reflects_commit`. This is generated; a hand-maintained `docs/architecture.md`, if present, is
> authoritative and reconciled below — not replaced.

## Stack

- Language / runtime: TypeScript ^5.6.3 on Node 22 (`apps/api/Dockerfile:1` `node:22-alpine`; `.github/workflows/ci.yml`, node-version 22).
- Monorepo: pnpm workspaces (`pnpm-workspace.yaml`: `apps/*`, `packages/*`) and turbo ^2.1.3 (`turbo.json`).
- Backend: Fastify ^5 with `@fastify/{cors,helmet,sensible,websocket}`, BullMQ ^5.21 over ioredis, zod ^3.23 and nodemailer (`apps/api/package.json`).
- Data: Drizzle ORM ^0.35 with drizzle-kit ^0.26 and `postgres` ^3.4 (`packages/db/package.json`). Runs on Postgres 16 and Redis 7 (`docker-compose.yml`).
- Frontends: React ^18.3, Vite ^5.4, Tailwind ^3.4 and lucide-react, deployed to Cloudflare Pages (`apps/*/wrangler.jsonc`).
- Build, test and lint:
  - Root: `pnpm build`, `pnpm test`, `pnpm check-types`, `pnpm test:e2e`, `pnpm db:generate` and `pnpm db:migrate` (root `package.json`).
  - `pnpm lint` (`turbo run lint`) exists, but **no package defines a `lint` script**, so it does nothing. `lint_cmd` is left empty for that reason.
  - API unit tests: `vitest run test/unit`. Integration tests (`test:all`) are not in `pnpm test`.
  - CI (`.github/workflows/ci.yml`) runs `pnpm check-types` + `pnpm test`, then Playwright e2e, then Coolify deploy to staging or production.

## C4 — system as it is

```mermaid
C4Container
    title Current containers — inDirect CRM
    Person(seller, "Seller", "Instagram shop owner")
    Person(customer, "Customer", "Buyer in Instagram Direct")
    System_Ext(meta, "Meta Graph API", "Instagram Direct messaging + webhooks")
    System_Ext(mono, "Monobank Acquiring", "Invoices + payment webhooks")
    System_Ext(np, "Nova Poshta API", "Cities, warehouses, waybills")
    System_Ext(checkbox, "Checkbox", "Fiscal receipts")
    Container(landing, "landing", "React + Vite", "Marketing site and legal pages")
    Container(dashboard, "dashboard", "React + Vite", "Seller hub: chats, orders, settings")
    Container(checkout, "checkout", "React + Vite", "Buyer in-app checkout")
    Container(api, "api", "Fastify + TypeScript", "REST, webhooks, WebSocket, queue workers")
    ContainerDb(pg, "PostgreSQL", "Postgres 16 via Drizzle", "Sellers, conversations, messages, orders, feedback")
    ContainerDb(redis, "Redis", "Redis 7", "BullMQ queues, seller event pub/sub, token cache")
    Rel(seller, dashboard, "Uses", "HTTPS")
    Rel(customer, meta, "Writes in Direct")
    Rel(customer, checkout, "Pays", "HTTPS")
    Rel(dashboard, api, "REST + WebSocket", "JWT")
    Rel(checkout, api, "Public REST")
    Rel(meta, api, "Webhooks")
    Rel(mono, api, "Payment webhooks")
    Rel(api, meta, "Send API")
    Rel(api, mono, "Create invoice")
    Rel(api, np, "Create waybill")
    Rel(api, checkbox, "Issue receipt")
    Rel(api, pg, "Drizzle")
    Rel(api, redis, "BullMQ + pub/sub")
```

## Module inventory

| Module | Path | Layers | Wired at | Responsibility |
|---|---|---|---|---|
| api | `apps/api/src` | routes / services / queues / plugins / config / utils (no controller or repository layer) | `apps/api/src/server.ts:21-98` | REST, webhooks, WebSocket, BullMQ workers, external integrations |
| dashboard | `apps/dashboard/src` | `App.tsx` (all state) / `components/{chats,orders,settings}` / `api/client.ts` / `types.ts` | `apps/dashboard/src/main.tsx`; tabs in `App.tsx:44,707,774,789` | Seller hub: chats, 1-click invoice, orders, settings |
| checkout | `apps/checkout/src` | `App.tsx` / `components/*` / `api/client.ts` | `apps/checkout/src/App.tsx:68-70` (slug from pathname) | Buyer checkout: recipient, Nova Poshta delivery, Monobank pay |
| landing | `apps/landing/src` | `App.tsx` (pushState router) / `components/*` / `pages/*` | `apps/landing/src/App.tsx` | Marketing site, terms, privacy, data deletion |
| e2e | `apps/e2e` | Playwright specs | `apps/e2e/playwright.config.ts:13` | Checkout (iPhone 14) and dashboard settings e2e |
| @crm/db | `packages/db/src` | schema / client / migrate | `packages/db/src/index.ts`, `schema.ts` | Drizzle schema, DB client, migrations |
| @crm/validation | `packages/validation/src` | zod schemas | `packages/validation/src/index.ts:4,28` | Phone, quick-link (invoice) and feedback schemas |
| @crm/shared | `packages/shared/src` | TS types only | `packages/shared/src/index.ts:1-40` | Order status, sender type, Nova Poshta types, checkout DTOs |
| @crm/tsconfig | `packages/tsconfig` | config | `base.json`, `node.json`, `react.json` | Shared TypeScript configs |
| proto | `proto/*.html` | static HTML | not imported | Early design mockups (app, landing, pay), not code |

## Conventions (cited — the rules a new feature must match)

- **Module wiring / registration:** each route file is a Fastify plugin registered with a prefix in `server.ts:86-96`. Infrastructure is registered as `fastify-plugin` decorators: `db` (`plugins/db.ts:12-38`), `redis` (`plugins/redis.ts`), and `orderQueue` / `metaQueue` plus workers (`plugins/queues.ts:19-49`, which depends on `db-plugin` and `redis-plugin`). Env config is a zod schema parsed at import (`apps/api/src/config/env.ts:7-37`).
- **Auth:** seller JWT is an HMAC-SHA256 token signed with `APP_SECRET` (`apps/api/src/utils/jwt.ts:24-45`, 30 days). Each handler calls `extractSellerFromRequest(request)` and returns `reply.unauthorized(...)` when it fails (`apps/api/src/routes/conversations.ts:26-30`). This pattern is used in conversations, orders, seller and delivery. Checkout and webhooks are public. The dashboard keeps the token in localStorage under `indirect_auth_token` and sends it as Bearer (`apps/dashboard/src/api/client.ts:54-60`).
- **Error handling:** `@fastify/sensible` reply helpers (`reply.badRequest`, `reply.unauthorized`, …), e.g. `apps/api/src/routes/webhooks.ts:105`. There is no global `setErrorHandler`. User-facing messages are in Ukrainian.
- **Validation:** route-local zod schemas (`apps/api/src/routes/conversations.ts:9-16`) and shared schemas in `@crm/validation` (`packages/validation/src/index.ts:28` `createQuickLinkSchema`). Not every route validates its input.
- **IDs:** prefixed template-string text IDs, not UUIDs. Examples:
  - `seller_${igUserId}` (`apps/api/src/routes/auth.ts:241`)
  - `conv_${sellerId}_${customerIgId}` (`apps/api/src/queues/meta-worker.ts:165`)
  - `msg_${Date.now()}_…` (`apps/api/src/routes/conversations.ts:214`)

  Order IDs are short URL slugs built as `'k9' + Math.random().toString(36).substring(2, 6)` (`apps/api/src/routes/conversations.ts:445`).
- **Money:** amounts are integer kopecks (`packages/db/src/schema.ts:94`).
- **Persistence / DB access:** route handlers query `fastify.db` (Drizzle) directly, with operators re-exported from `@crm/db` (`packages/db/src/index.ts:5-7`). There is no repository layer.
- **Migrations:**
  - drizzle-kit generates them as `packages/db/drizzle/NNNN_<random_words>.sql` with `meta/_journal.json` (`packages/db/drizzle.config.ts:7-16`; files 0000–0003). They are applied by `tsx src/migrate.ts` and also on API boot (`apps/api/src/index.ts:7`).
  - Some columns are also added by raw DDL at boot in `apps/api/src/plugins/db.ts:15-34` (see constraints below).
- **Async work:** BullMQ queues `order-processing` (job `create-ttn-and-notify`, 5 attempts, `apps/api/src/queues/order-queue.ts:13-16`) and `meta-incoming` (3 attempts, `apps/api/src/queues/meta-queue.ts:10-13`). Webhooks reply right away and push the work to a queue (`apps/api/src/routes/webhooks.ts:37`, `:167`).
- **Inter-module communication:**
  - **Inside the API:** direct calls into service classes, e.g. `MetaService` and `CheckboxService` (`apps/api/src/services/*.ts`).
  - **API to dashboard:** realtime pushes through `broadcastSellerEvent` on the Redis pub/sub channel `seller:events` and per-seller WebSockets (`apps/api/src/services/events.ts:47,77,95`; `apps/api/src/routes/ws.ts:6`). Event types are `NEW_MESSAGE`, `MESSAGE_REACTION_UPDATED`, `CONVERSATION_UPDATED` and `ORDER_UPDATED` (`apps/dashboard/src/App.tsx:218-320`). When the WebSocket is down, the dashboard polls every 5s (`apps/dashboard/src/App.tsx:352-360`).
- **External integrations:** each one is a service class in `apps/api/src/services/`:
  - Meta Graph v21.0 (`meta.ts:45`, sends with `messaging_type: 'RESPONSE'` at `meta.ts:118`)
  - Monobank (`monobank.ts:32`)
  - Nova Poshta (`nova-poshta.ts:39`)
  - Checkbox (`checkbox.ts:36`)
  - SMTP and Telegram (`email.ts:21,176`)

  Per-seller credentials live on the `sellers` row (`packages/db/src/schema.ts:33-48`). Global ones come from env.
- **Logging:** the Fastify (pino) logger in routes; workers and services use `console.*` with tags like `[BullMQ]` and `[EventBus]` (`apps/api/src/queues/order-worker.ts:21`).
- **Tests:**
  - **API:** Vitest, unit tests in `apps/api/test/unit/*.test.ts` (e.g. `order-worker.test.ts`, `conversations-routes.test.ts`); integration tests in `apps/api/test/integration/{checkout,webhooks}.test.ts`, run only by `test:all`.
  - **Frontends:** Vitest with jsdom and Testing Library (`apps/dashboard/src/test/setup.ts`), tests in `components/**/__tests__/`.
  - **E2E:** Playwright in `apps/e2e/tests/*.spec.ts`.
  - Workers do not start when `NODE_ENV=test` (`apps/api/src/plugins/queues.ts:26-29`).
- **UI / styling:** hand-written Tailwind utility classes on a dark slate and indigo theme. There is no component library (details in §Frontend / UI foundation below).
- **Demo mode:** `?demo=true` makes every dashboard API call return in-memory mocks or localStorage data (`apps/dashboard/src/api/client.ts:24-26,757-797`). Every new dashboard endpoint needs a demo branch.
- **UI language:** Ukrainian strings hardcoded in the components, with no i18n library (`apps/dashboard/index.html:2` `lang="uk"`).

## Datastores

| Store | Engine | Accessed via | Notes |
|---|---|---|---|
| Main DB | PostgreSQL 16 | Drizzle (`fastify.db`, `packages/db/src/schema.ts`) | Tables `sellers` :27, `conversations` :62 (`isWithin24hWindow` :70, `isAutopilotEnabled` :71), `messages` :76 (`senderType` enum includes `AI_AGENT` :16), `orders` :87, `feedback` :127. Seller secrets are stored as plain text (:33–:48). |
| Queues / bus / cache | Redis 7 | ioredis + BullMQ (`apps/api/src/plugins/redis.ts`, `plugins/queues.ts`) | Queues `order-processing` and `meta-incoming`; pub/sub `seller:events`; Checkbox token cache key `checkbox_token_<key>` (`services/checkbox.ts:316`). `enableOfflineQueue: false` (`redis.ts:16`). |

## Frontend / UI foundation

- **Component library / design system:** **none**. There is no HeroUI, Radix or shadcn, although `PROJECT_SPEC.md` §3 names HeroUI. Every app has its own components in `apps/<app>/src/components/`, and there is no shared UI package (`@crm/shared` exports types only).
- **Design tokens:** `apps/dashboard/tailwind.config.js` (the same file exists in checkout):
  - fonts: `sans` is Plus Jakarta Sans, `display` is Space Grotesk, both loaded from Google Fonts in `apps/dashboard/index.html`;
  - colors: `brand` 50–700 (indigo, `#6366f1` at 500), `np` `#ED1C24`, `mono` `#000`;
  - shadows: `glow` and `card`.
- **Styling approach:** Tailwind 3 utility classes only. Global CSS is just the Tailwind directives and scrollbar helpers (`apps/dashboard/src/index.css`).
  - The UI is dark-only in practice: `bg-slate-950 text-slate-100`. `darkMode: 'class'` is configured but no component uses `dark:` variants.
  - The standard card is `bg-slate-900/60 border border-slate-800 rounded-2xl`, with `text-indigo-400` accents.
- **Shared primitives** (local to each app): `Toast.tsx` and `Icons.tsx` (inline SVG plus lucide-react), and the layout shell `Sidebar.tsx` (desktop) / `BottomNav.tsx` (mobile) in `apps/dashboard/src/components/`.
- **State / data-fetching:** plain React `useState`/`useEffect`, all held in `apps/dashboard/src/App.tsx` (809 lines). There is no router, store or query library. The API client (`apps/dashboard/src/api/client.ts`) calls `fetch` directly in each function.
- **Closest UI precedents:**
  - **Settings section:** cards inside the single `<form>` in `apps/dashboard/src/components/settings/SettingsView.tsx`, such as the Checkbox card (:1139) and the Monobank card (:678). Each card has a header (icon tile, title, subtitle, status pill), and each field has its own `useState`. `handleSubmit` (:626) sends a partial `SellerSettings` to `onSave`, which calls `PUT /api/seller/settings` (`apps/dashboard/src/api/client.ts:740`) and then reloads the settings. Masked secrets end in `…Masked` (`apps/dashboard/src/types.ts:66-80`).
  - **Chat thread:** `apps/dashboard/src/components/chats/ActiveChat.tsx`. Bubbles render by `msg.sender === 'seller'` (:276); the dashboard `Message.sender` type has only `'seller' | 'customer'` (`apps/dashboard/src/types.ts:9`), with no AI variant. The invoice drawer is at :465-510 and `handleSendInvoice` at :186-203.
  - **List screen:** `apps/dashboard/src/components/orders/OrdersView.tsx`.
  - **Modal:** the delete-account confirm in `SettingsView.tsx:~1317`.

## Where things live / closest precedents

- **A new seller-facing API capability** goes in a route file under `apps/api/src/routes/`, registered with a prefix in `server.ts:86-96`. Model it on `POST /api/conversations/:id/invoice` (`apps/api/src/routes/conversations.ts:430`): JWT check, then zod validation, then a Drizzle write, then a Meta send, then `broadcastSellerEvent`.
- **New asynchronous or event-driven processing:**
  1. Add a BullMQ queue and worker under `apps/api/src/queues/` and register them in `plugins/queues.ts`.
  2. Model it on `meta-incoming`: the webhook pushes to the queue (`apps/api/src/routes/webhooks.ts:37`), and `meta-worker.ts` upserts the conversation and message and then broadcasts.
- **A new external integration:** a service class in `apps/api/src/services/`, with per-seller credentials as columns on `sellers` and a validate endpoint in `routes/seller.ts`. Model it on Checkbox (`services/checkbox.ts`; `routes/seller.ts:77`).
- **A post-payment side effect** goes in `processOrderJob` (`apps/api/src/queues/order-worker.ts`), which today does the Nova Poshta waybill, then the Checkbox receipt (:145-187), then the Direct notification, then the broadcast. Jobs are enqueued from `webhooks.ts:167` and `checkout.ts:218`.
- **A new settings section:** a card in `SettingsView.tsx`, with fields added to `SellerSettings` (`apps/dashboard/src/types.ts`), the `GET`/`PUT /api/seller/settings` handlers (`apps/api/src/routes/seller.ts:146,213`), and the demo branch in `client.ts:757-797`.
- **A schema change:** edit `packages/db/src/schema.ts`, then `pnpm db:generate` creates a new `packages/db/drizzle/NNNN_*.sql`, then `pnpm db:migrate`.
- **A new screen or UI component:** compose it in `apps/dashboard/src/components/<area>/` from the existing Tailwind card, drawer and modal patterns above, and route it through `TabId` (`apps/dashboard/src/types.ts:1`) and `App.tsx`.

## Constraints & known tech-debt

- **Webhook signatures are skipped when secrets are missing.** Meta verification is skipped without `META_APP_SECRET` (`apps/api/src/routes/webhooks.ts:42-45`). Monobank `X-Sign` verification is skipped when `MONO_TOKEN` is empty or `NODE_ENV=test` (`webhooks.ts:102`). Any new flow that turns a webhook into an action inherits this.
- **The Monobank webhook doesn't check the paid amount and ignores `reversed`.** It does not compare `payload.amount` with `order.amount`, and has no branch for `reversed` (`apps/api/src/routes/webhooks.ts:145-179`). There is no in-product refund: `CheckboxService.createReturnReceipt` (`services/checkbox.ts:280`) is called only from tests, and the Monobank service has no refund method.
- **The 24h messaging window isn't tracked.** `isWithin24hWindow` is only ever set to `true` (`apps/api/src/queues/meta-worker.ts:185,198`). Meta send failures in the invoice route are logged but still show as a sent message (`apps/api/src/routes/conversations.ts:474-515`).
- **Echo deduplication only matches seller messages.** Unmatched Meta echoes are saved as `SELLER`, and only the last 5 `SELLER` messages within 120s are compared (`apps/api/src/queues/meta-worker.ts:222-267`). Messages from another sender type, such as `AI_AGENT`, would be duplicated.
- **Schema drift risk.** `plugins/db.ts:15-34` runs ad-hoc DDL at boot, outside the drizzle journal, and a failed `runMigrations` is only a warning (`apps/api/src/index.ts:8-10`).
- **Secrets and defaults:**
  - seller credentials are stored as plain text (`packages/db/src/schema.ts:33-48`);
  - `APP_SECRET` and the DB credentials have dev defaults in code (`apps/api/src/config/env.ts:11-12`);
  - `POST /api/auth/dev-login` is guarded only by `NODE_ENV` (`apps/api/src/routes/auth.ts:344-347`).
- **Production code contains demo and mock data:** the Nova Poshta fallback dataset (`apps/api/src/services/nova-poshta.ts:43-57`), the demo shop (`apps/api/src/queues/meta-worker.ts:116`) and a demo receipt URL (`apps/api/src/services/checkbox.ts:155`).
- **Redis errors are swallowed.** Connection errors only log a warning and the offline queue is off (`apps/api/src/plugins/redis.ts:16`), so commands fail while Redis is down.
- **CORS is broad.** Any `*.pages.dev` and any localhost origin is allowed (`apps/api/src/server.ts:66-69`).
- **The dashboard is a monolith.** `App.tsx` (809 lines) and `SettingsView.tsx` (1381 lines) hold all the state, so new features add to them unless they introduce a module.
- **Lint and integration tests aren't gated.** There are no lint scripts, and API integration tests are not part of `pnpm test` or CI.

## Reconciliation with the authored architecture doc

There is no `docs/architecture.md`. The authored reference is `PROJECT_SPEC.md` (§3 domains and stack, §4 component diagram, §10 Autopilot extension, §11 monorepo structure), together with the deployment and integration plans in `docs/*.md`. The code matches its overall shape: four apps, a Fastify + BullMQ + Drizzle backend, the Monobank → waybill → Direct pipeline, and the Autopilot hooks in the schema. It differs in these places:

- **HeroUI:** §3 lists HeroUI for the dashboard, but none is installed. The UI is plain Tailwind.
- **PWA:** §1.2 and §3 call the dashboard a "PWA", but it has no manifest or service worker.
- **Domains:** §3 uses `myservice.ua` placeholders. The deployed domains are `indirect.biz`, `app.indirect.biz` and `api.indirect.biz` (`apps/dashboard/src/api/client.ts:3-10`; `docs/META_INTEGRATION_PLAN.md`).
- **Checkbox fiscalization** exists in code (`apps/api/src/services/checkbox.ts`, `order-worker.ts:145-187`) but isn't in the MVP scope list of §2.1.
- **§10 Autopilot** describes an `ai-agent-queue`, LLM tool calls and `🤖` labelling. None of it is implemented beyond the `isAutopilotEnabled` and `AI_AGENT` schema fields.

`PROJECT_SPEC.md` was not modified.
