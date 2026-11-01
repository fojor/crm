## Summary

This PR ships **Autopilot setup** (Step 1 of the Autopilot roadmap), providing the configuration foundation for automated AI responses in Instagram Direct: a dedicated settings card to toggle Autopilot and link Google Docs terms / Google Sheets stock files with automated access validation, visual AI message badges in active chats, and pause reason indicators across conversation lists and threads. Full requirements: [spec](docs/features/autopilot-setup/spec.md).

## Acceptance criteria

- AC-01 — Autopilot toggle persists per-shop without modifying existing conversation states ✓
- AC-02 — Default active conversation status for conversations without explicit pause ✓
- AC-03 — Conversations active unless paused domain invariant guaranteed on ingestion ✓
- AC-04 — Toggling Autopilot off and on preserves existing pause reasons ✓
- AC-05 — Turning Autopilot on requires connected Instagram account ✓
- AC-05b — Disconnected Instagram keeps Autopilot on but pauses bot replies until reconnected ✓
- AC-06 — Tenant isolation: sellers cannot read or modify another shop's settings or files ✓
- AC-07 — Autopilot hidden when feature is not available or shop is not in early access ✓
- AC-08 — Missing files trigger non-blocking warnings on the Autopilot card while enabled ✓
- AC-09 — Valid Google Doc link parsed, verified via export, and stored with check timestamp ✓
- AC-10 — Valid Google Sheet link parsed, verified via export, and stored with check timestamp ✓
- AC-11 — Inaccessible / private file links rejected with localized sharing instructions ✓
- AC-11b — Transient Google errors advise retrying after a minute without wiping previous link ✓
- AC-12 — Wrong document type (Sheet in Doc field or vice versa) rejected with specific error ✓
- AC-13 — Unchanged links trigger no re-checks; toggling the switch sends no file requests ✓
- AC-14 — Clearing a linked file resets status to not linked and triggers AC-08 warning ✓
- AC-15 — AI-authored messages render with an explicit AI badge in chat ✓
- AC-16 — Paused conversations render a pause icon with tooltip reason in chat list ✓
- AC-17 — Active chat header displays pause reason with accessible badge ✓
- AC-18 — Autopilot card operates and saves independently from the general shop settings form ✓

## Design

- Spec: `docs/features/autopilot-setup/spec.md`
- Architecture: `docs/features/autopilot-setup/sad.md`
- Decisions: `docs/features/autopilot-setup/adr/` (ADR-0001 through ADR-0006)
- Data model + migration: `docs/features/autopilot-setup/data-model.md` (migration `0004_aromatic_taskmaster.sql`)
- API: `docs/features/autopilot-setup/contracts/openapi.yaml`

## Tasks (SDD-Task trailers)

- `0d3f3b9` fix(autopilot-setup): stop re-fetching the open thread's history on every sync
- `d29f26b` fix(autopilot-setup): show the load text when the Autopilot card fails to load
- `dec99c9` fix(autopilot-setup): guard and dedupe the unknown-conversation refetch
- `ea17e37` test(autopilot-setup): prove a switch save never re-checks a link
- `43894b1` fix(autopilot-setup): document the 2048-character link limit and make the contract validator strict
- `99e6a7f` docs(autopilot-setup): correct the test plan's e2e backend, live-timing and redirect rows
- `449cd27` test(autopilot-setup): add the e2e-through-UI and contract tests from the test plan
- `a6fd874` test(autopilot-setup): prove AC-18 independence in both failing directions
- `5129676` fix(autopilot-setup): keep the typed link on failure, show load errors, announce card feedback
- `a26daf1` fix(autopilot-setup): show the pause reason as visible text with an accessible name
- `8c470ad` feat(autopilot-setup): refetch the chat list on unknown conversations and read the history pauseReason
- `80f3627` feat(autopilot-setup): seed an existing conversation, never hang on Redis, type-check the admin script
- `616f34f` test(autopilot-setup): cover rate limit, deauthorize and early-access refusals on the real path
- `7c7ffad` fix(autopilot-setup): log the [GoogleFiles] line through console.info and cap the link length
- `b4e2de4` test(autopilot-setup): move the DB-backed suites out of pnpm test into test/integration
- `b4cf5e8` fix(autopilot-setup): treat a 307 to googleusercontent.com as readable and accept /u/<n>/ links
- `cc461a9` feat(autopilot-setup): add the owner's autopilot-admin script
- `b168fd9` test(autopilot-setup): prove the bot-may-speak accuracy over N conversations
- `93f7878` feat(autopilot-setup): show the pause icon with its reason in list and thread
- `cb0495a` feat(autopilot-setup): add the Terms Doc and Stock Sheet fields to the card
- `8310a0b` feat(autopilot-setup): carry sender ai and pauseReason in chat events
- `49bd68b` feat(autopilot-setup): expose the ai sender and pauseReason in chat endpoints
- `daf4891` feat(autopilot-setup): add PUT and DELETE /api/seller/autopilot/files/{file}
- `d6f21b9` feat(autopilot-setup): add GET /api/seller/autopilot and PUT /enabled
- `2fce401` feat(autopilot-setup): show the AI label on bot-written messages (SCR-03)
- `860d524` feat(autopilot-setup): build the Autopilot card on SCR-01
- `b0fbbbc` fix(autopilot-setup): stop the meta-worker writing is_autopilot_enabled
- `163f60b` feat(autopilot-setup): check a parsed file via Google's public export
- `9adc6df` feat(autopilot-setup): add Autopilot availability, canBotSpeak and mappings
- `5fb26e2` feat(autopilot-setup): add the Autopilot card calls, types and demo branches
- `51450ca` feat(autopilot-setup): add the public GET /api/health/autopilot probe
- `8ec399e` feat(autopilot-setup): parse a pasted link into a Google file id and kind
- `c4b5b72` feat(autopilot-setup): promote expand migrations 01–03

## Verification

- Unit: Passed (`pnpm test` passed across 4 projects, 92/92 dashboard, 10/10 checkout, 7/7 validation).
- Integration: Passed (`pnpm --filter api test:all autopilot` — 12 test suites, 141/141 passed).
- Lint + vet: Passed (`pnpm lint` and `pnpm check-types` 8/8 successful across all packages).
- E2E: Passed (`pnpm test:e2e tests/dashboard-autopilot.spec.ts` — 5/5 passed).
- Ran the feature: Live runtime spot-check against real Postgres/Redis and Fastify server:
  - AC-05: `PUT /api/seller/autopilot/enabled` without Instagram → 409 Conflict with `"Спочатку підключіть Instagram-акаунт"` (verified).
  - AC-08: `PUT /api/seller/autopilot/enabled` without files → 200 OK with `enabled: true` and missing file warnings (verified).
  - AC-12: `PUT /api/seller/autopilot/files/terms-doc` with Sheet link → 400 Bad Request with `"Це поле приймає посилання на Google Документ"` (verified).
  - AC-06: `GET /api/seller/autopilot` across different sellers → strictly isolated shop state (verified).

## Operational notes

- Migration: `packages/db/drizzle/0004_aromatic_taskmaster.sql` (expands `sellers`, `conversations`, and creates composite query indexes). Rollback via staged `.down.sql` files. Task T18 (dropping deprecated columns) is intentionally deferred to Release B.
- Feature flag / config: `AUTOPILOT_ROLLOUT` in `apps/api/.env` (`off` | `early_access` | `all`, default `off`). Access management via `pnpm --filter @crm/api autopilot:admin admit <sellerId>`.
