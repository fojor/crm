# API sync report — autopilot-setup (2026-10-31)

Inputs: `data-model.md` (present, so this is the default path), `sad.md` §6 (3 critical flows + 8 `sequences` flows, found), `spec.md` §4/§5 (found), ADR-0001..0008, `CONTEXT.md`. `target_surfaces: [backend-service, web-frontend]` → HTTP/OpenAPI, plus `events.md` because CF3 has a `<message-bus>`. Size M (`.size`), route `standard` (`.route`).

Lint: `npx @redocly/cli@1.25.0 lint contracts/openapi.yaml` → valid, 0 errors and 3 warnings (no `info.license`, a localhost server, no 4xx on the public health probe). All three are accepted. `spectral` is not wired in the repo; add a lint step to CI if wanted.

## A. Field origins

| schema_path | origin | confidence |
|---|---|---|
| getAutopilotCard.data.available | derived: `AUTOPILOT_ROLLOUT` env × data-model → `sellers.autopilot_admitted` (ADR-0005) | high |
| getAutopilotCard.data.enabled | data-model → `sellers.autopilot_enabled` (boolean NOT NULL) | high |
| getAutopilotCard.data.instagramConnected | data-model → `sellers.ig_access_token IS NOT NULL` (existing, `0000_young_post`) | high |
| getAutopilotCard.data.termsDoc.status | derived from `sellers.terms_doc_url` (ADR-0004: readable / not_linked only, AC-11b) | high |
| getAutopilotCard.data.termsDoc.url | data-model → `sellers.terms_doc_url` (text NULL) | high |
| getAutopilotCard.data.termsDoc.checkedAt | data-model → `sellers.terms_doc_checked_at` (timestamp NULL) | high |
| getAutopilotCard.data.stockSheet.* | data-model → `sellers.stock_sheet_url` / `stock_sheet_checked_at` (same as termsDoc) | high |
| (not exposed) `terms_doc_file_id`, `stock_sheet_file_id` | data-model; internal to the link check (ADR-0006) | — |
| setAutopilotEnabled.enabled (request) | data-model → `sellers.autopilot_enabled` | high |
| saveLinkedFile.file (path) | data-model → which column block (`terms_doc_*` / `stock_sheet_*`); spec US-02, US-03 | high |
| saveLinkedFile.url (request) | data-model → `sellers.<file>_url` (text, unbounded, so no `maxLength`) | high |
| Error.details.field | derived: the card field (sad §8 «the right text next to the right field») | medium |
| Error.details.expected | spec AC-12 «tells the Seller which kind of file that field expects» | medium |
| Error.details.reason | sad §6 CF1 branches «limit reached» vs «timeout, throttled or Google error» | medium |
| saveLinkedFile 429 `Retry-After` | spec §6.1 «10 link checks per minute per Shop», a 60 s counter expiry (sad §8) | medium |
| listConversations.data[].pauseReason | data-model → `conversations.pause_reason` (enum SELLER/NEEDS_PERSON, NULL) | high |
| listConversations.data[].isAutopilotEnabled | **removed**: data-model `04` drops `conversations.is_autopilot_enabled` (ADR-0003) | high |
| listConversations.data[] (other fields) | existing response (`routes/conversations.ts:76-88`), unchanged | high |
| listConversationMessages.data[].sender | data-model → `messages.sender_type` (enum, `AI_AGENT` → `ai`; ADR-0008) | high |
| listConversationMessages.pauseReason | data-model → `conversations.pause_reason`; sad §6 «… plus the pause reason» | high |
| listConversationMessages.data[] (other fields) | existing response (`routes/conversations.ts:153-168`), unchanged | high |
| getAutopilotHealth.status | sad §7 «returns only ok/fail — no Shop data» | high |
| events NEW_MESSAGE.data.message.sender | same as `listConversationMessages.data[].sender` | high |
| events CONVERSATION_UPDATED.data.pauseReason | data-model → `conversations.pause_reason`; sad §8 Events | high |

No `low` rows. Every field traces to a data-model column, an existing response or a cited SAD/spec line.

## B. Drift checklist

1. **Endpoint ↔ data-model** *(core)* — ✓. `getAutopilotCard`, `setAutopilotEnabled`, `saveLinkedFile` and `removeLinkedFile` read or write the `sellers` Autopilot columns. `listConversations` and `listConversationMessages` read `conversations.pause_reason` and `messages.sender_type`. `getAutopilotHealth` reads all three tables.
2. **Error code ↔ repo error definitions** *(core)* — ✓ (proposal). **No error registry was found.** The repo returns `@fastify/sensible` bodies `{statusCode, error, message}` with no `code` anywhere. The 8 codes in `Error.code` are the contract's proposal for the new `routes/autopilot.ts`; `implement` sets them via `err.code`, which the Fastify serializer already emits. The existing conversation endpoints keep `LegacyError` (no code), so their bodies don't change.
3. **Validation ↔ constraint** *(core)* — ✓. `enabled` is a boolean (NOT NULL). The `url` columns are unbounded `text`, so the request has only `minLength: 1` and the real validation is the ADR-0006 parser (it can't be expressed as a `pattern` without diverging from the parser, so none is copied). `PauseReason` and `MessageSender` mirror the enum values one to one through the documented mappings. `LinkedFile.status` has exactly the two states of AC-11b.
4. **OpenAPI ↔ sequence** *(supporting)* — ✓ with 2 notes:
   - Every `alt` branch has a response. CF1 and «saves a Stock Sheet link»: wrong kind → 400, limit or counter down → 429/503, not shared → 422, Google error or timeout → 503, readable → 200. CF2: not available → 403, Instagram not connected → 409, allowed → 200. «Opens the card»: no session → 401, not available → 200 `AutopilotUnavailable`. «Removes a file link»: not available → 403. «Chat list and conversation»: not of this Shop → 404, available or not → field present or omitted. CF3: available or not → payload with or without the fields.
   - **Note 1, accepted (repo precedent, not a sequence gap):** `404 seller.not_found` (a valid token whose Shop row is gone) and `400 request.invalid_body` have no §6 branch. Both follow existing handlers (`routes/seller.ts:157-159`, zod in `routes/conversations.ts`). Nothing needs to go back to `sequences`.
   - **Note 2, accepted:** CF2 draws «on, plus a warning per missing file» as a server reply. The contract returns the full card state, and the UI derives the AC-08 and AC-05b warnings from `enabled`, `instagramConnected` and each `status`. The outcome is the same and no field is invented. The sequence wording can stay.

Back-feed coverage:

| AC | Operation / response |
|---|---|
| AC-01, AC-02 | `setAutopilotEnabled` 200 |
| AC-03 | internal `canBotSpeak` (no endpoint); `listConversations` `pauseReason: null` for never-paused conversations |
| AC-04 | `setAutopilotEnabled` writes no pause; `pauseReason` shown while off |
| AC-05 | `setAutopilotEnabled` 409 `autopilot.instagram_disconnected` |
| AC-05b | `getAutopilotCard` `instagramConnected` (+ the existing deauthorize webhook, unchanged) |
| AC-06 | no Shop id in any request; `listConversationMessages` 404 |
| AC-07 | 403 `autopilot.not_available`; `AutopilotUnavailable`; field omission in the chat endpoints and events |
| AC-08 | `getAutopilotCard` / any 200 card state (warnings derived in the UI) |
| AC-09, AC-10 | `saveLinkedFile` 200 |
| AC-11 | `saveLinkedFile` 422 `autopilot.not_shared`; independent requests (ADR-0007) |
| AC-11b | `saveLinkedFile` 429 / 503 `autopilot.cannot_check` |
| AC-12 | `saveLinkedFile` 400 `autopilot.wrong_kind` |
| AC-13 | by construction: an unchanged link sends no `saveLinkedFile` |
| AC-14 | `removeLinkedFile` 200 |
| AC-15 | `ChatMessage.sender: ai`; `NEW_MESSAGE` |
| AC-16, AC-17 | `pauseReason` in the list, the history and `CONVERSATION_UPDATED` |
| AC-18 | by construction: separate operations; `PUT /api/seller/settings` untouched |

Every operation maps to a §4 story: US-01 → card, enabled, health · US-02, US-03 → files · US-04 → card, files DELETE · US-05 → messages · US-06 → conversations. **No orphan sequences.** The deauthorize and Meta message flows use existing webhook endpoints whose contract doesn't change, and the admin script is not HTTP.

Flags: 2 supporting notes, 0 core. Below the pause threshold.

## C. Deviations from the skill defaults (by ADR-0001 + sad §2 binding conventions)

| Default | Contract | Why |
|---|---|---|
| `/api/v1/...` URL versioning | `/api/seller/autopilot...`, `/api/conversations...` | ADR-0001 extends the existing unversioned API; a lone `/v1` would split the dashboard client |
| Cursor pagination | the existing list endpoints stay unpaginated; the new endpoints are single-resource | Only fields are added to existing lists; paginating them is out of scope |
| Error `{code, message, details?}` | `{statusCode, code, error, message, details?}` on new routes; `LegacyError` on existing ones | Superset of the default on the repo's `@fastify/sensible` body; existing bodies unchanged |
| snake_case-neutral schema fields | camelCase (`instagramConnected`, `checkedAt`, `pauseReason`) | Every existing response is camelCase |
| `Idempotency-Key` on mutating calls | not used | No §6 mutating flow has a retry note or async actor; `PUT`/`DELETE` here are naturally idempotent |
| Event `module.action.vN` + `event_id` head | existing `{type, sellerId, data}`, `NEW_MESSAGE` / `CONVERSATION_UPDATED` | Additive change to existing events (events.md) |

## D. Open points for later stages

- `tasks`/`implement`: register `routes/autopilot.ts` with prefix `/api/seller/autopilot` next to `sellerRoutes`, and add a demo branch per operation in `client.ts` (sad §2).
- The R1/R2 spike (sad §11) may change the 422/503 mapping of Google responses. It would not change the contract shape.
