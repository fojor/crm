# Changelog — autopilot-setup

## autopilot-setup — Autopilot shop settings, linked Google files, and chat markers

**What:** Sellers can now turn on Autopilot per shop in dashboard settings, connect their Google Docs delivery/refund terms and Google Sheets stock/price files via public links with automated accessibility and kind checks, view AI-authored messages labeled with an AI badge, and track paused conversations with explicit pause reasons.

**Why:** Solves the setup and visibility foundation for automated direct replies ([spec](spec.md) §1/§2). Decoupled the Autopilot settings card from the general shop settings form ([ADR-0001](adr/0001-extend-existing-api-and-dashboard.md)), defined dynamic bot eligibility checks at decision time ([ADR-0002](adr/0002-evaluate-bot-eligibility-at-decision-time.md)), implemented conversation pause reasons directly on the conversation entity ([ADR-0003](adr/0003-record-pause-as-nullable-reason.md)), grouped linked file attributes into atomic columns ([ADR-0004](adr/0004-group-linked-file-columns.md)), established an early access flag and staging demo seeder for release control ([ADR-0005](adr/0005-gate-early-access-with-admin-seeder.md)), and secured outbound Google document verification against SSRF with redirect rejection and rate limiting ([ADR-0006](adr/0006-secure-outbound-file-checks.md)).

**How to use:**
- Toggle Autopilot: `PUT /api/seller/autopilot/enabled` with `{ "enabled": true }`.
- Link Terms Doc: `PUT /api/seller/autopilot/files/terms-doc` with `{ "url": "https://docs.google.com/document/d/.../edit" }`.
- Link Stock Sheet: `PUT /api/seller/autopilot/files/stock-sheet` with `{ "url": "https://docs.google.com/spreadsheets/d/.../edit" }`.
- Check Status: `GET /api/seller/autopilot`.
- Manage early access (Coolify shell): `pnpm --filter @crm/api autopilot:admin admit <sellerId>`.
- Full contract: [openapi.yaml](contracts/openapi.yaml).

**Operational notes:**
- Migration: Adds `packages/db/drizzle/0004_aromatic_taskmaster.sql` (paired staged migrations under `docs/features/autopilot-setup/migrations/`). Adds `autopilot_enabled`, `autopilot_admitted`, and file columns to `sellers`, `pause_reason` to `conversations`, and creates composite performance indexes on `conversations` and `messages`. Applied on deploy; rollback via staged `.down.sql` scripts. Note: Task T18 (cleanup of deprecated columns) is intentionally scheduled for Release B per ADR-0002.
- Feature flag / config: `AUTOPILOT_ROLLOUT` in `apps/api/.env` (`off` | `early_access` | `all`, default `off`). Early access admission managed via CLI `pnpm --filter @crm/api autopilot:admin admit <sellerId>`.
- Rollback: Revert deployment and run `packages/db/drizzle` rollback / down migrations.

**Acceptance criteria delivered:** AC-01 through AC-18 (including AC-05b and AC-11b) — shop-level toggle, default-active conversation semantics, pause preservation across toggles, Instagram connection precondition, tenant isolation, staged rollout gate, missing file warnings, link parsing and access verification for Google Docs and Sheets, localized Ukrainian error guidance, change-detection save optimization, clearing links, AI label rendering in chat, pause icon in header/threads, independent card saving without dirtying other settings.
