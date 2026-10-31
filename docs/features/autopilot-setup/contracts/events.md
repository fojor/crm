---
status: Draft
owner: "Oleksii B"
reviewers: ["Tech Lead"]
updated_at: "2026-10-31"
feature_size: M
---

# Events — autopilot-setup

The async contract for the flows in `sad.md` §6 (critical flow 3, and «Owner admits a Shop and seeds staging»). The feature adds **no new event type**. It extends the payloads of two existing ones (sad §4 «Live updates», §8 Events).

**Deviation by ADR-0001 + sad §2 (binding repo conventions).** The events keep the repo's existing envelope `{type, sellerId, data}` (`apps/api/src/services/events.ts:10-14`) and the existing type names. The template's `module.action.vN` names and the `event_id` / `occurred_at` head are not used, because both changes are additive (an optional field, a new enum value) and the existing dashboard consumer already ignores unknown fields.

## Channel: `seller:events` → per-Seller WebSocket `/api/ws`

- **Producer:** `api` — `broadcastSellerEvent` (`services/events.ts:95`). It sends to the Seller's sockets on the local process, then publishes to Redis `seller:events`. Each other process forwards the event to its own sockets for that Seller.
- **Writers in this slice:** the owner's seed script `apps/api/scripts/autopilot-admin.ts` (staging only). From roadmap step 2 the bot writes; from step 3, takeover.
- **Consumers:** `dashboard` (`App.tsx` WebSocket handler). The socket authenticates with the Seller JWT (`?token=` or `Authorization: Bearer`; `routes/ws.ts:6-18`); an invalid token closes with 4001.
- **Delivery:** at-most-once (Redis pub/sub, no persistence). A missed event is covered by the dashboard's 5 s polling of `GET /api/conversations` and `GET /api/conversations/{id}/messages` (sad §6 CF3 `opt WebSocket down`).
- **Ordering:** none guaranteed across events. Within one write, `NEW_MESSAGE` is published before `CONVERSATION_UPDATED` (existing precedent `meta-worker.ts:275-300`).
- **Availability gate (ADR-0005, AC-07):** the producer adds the Autopilot fields only while Autopilot is available for the Shop. Otherwise a bot-written message goes out as `sender: "seller"` and `pauseReason` is omitted.

## Event: `NEW_MESSAGE` (existing, extended)

```json
{
  "type": "NEW_MESSAGE",
  "sellerId": "<seller-id>",
  "data": {
    "conversationId": "conv_<seller-id>_<customer-ig-id>",
    "message": {
      "id": "msg_<test-id>",
      "sender": "ai",
      "text": "Доставляємо Новою Поштою",
      "time": "10:14",
      "type": "text"
    }
  }
}
```

- **Change:** `data.message.sender` gains the value `ai`. Its schema is `MessageSender` in `openapi.yaml`, the same mapping as history: `messages.sender_type = AI_AGENT` → `ai` while Autopilot is available, otherwise `seller` (ADR-0008, AC-15).
- **Required fields:** `type`, `sellerId`, `data.conversationId`, `data.message.{id, sender, time, type}`, unchanged.
- **Origin:** sad §6 CF3 «publish new message … event for the Shop»; «Owner … seeds staging» `C->>B: publish new message`.

## Event: `CONVERSATION_UPDATED` (existing, extended)

```json
{
  "type": "CONVERSATION_UPDATED",
  "sellerId": "<seller-id>",
  "data": {
    "conversationId": "conv_<seller-id>_<customer-ig-id>",
    "pauseReason": "needs_person"
  }
}
```

- **Change:** an optional `data.pauseReason` (`PauseReason` in `openapi.yaml`: `seller` | `needs_person` | `null`). It is sent whenever a write sets or clears `conversations.pause_reason`, and only while Autopilot is available (AC-16, AC-17). The dashboard updates the pause icon in the chat list and the thread header from it. The existing optional fields (`lastMessageText`, `lastTime`, `unread`, `username`, `avatar`) are unchanged; a pause-only event may carry `pauseReason` alone.
- **Absent vs null:** absent = «no change to the pause, or not available»; `null` = «resumed» (from step 3).
- **Origin:** sad §6 CF3 «publish … conversation updated event for the Shop»; «Owner … seeds staging».

## Idempotency & retry

- **Idempotency:** both events carry state, not deltas (`message.id`, the absolute `pauseReason`), so applying one twice is harmless. The dashboard already de-duplicates messages by `id`.
- **Retry:** none. A failed Redis publish is swallowed (`services/events.ts:111-113`), and polling recovers within 5 s, which is outside the ≤ 2 s live-update target (sad §10 QG-3).
- **Dead-letter:** none. The upstream Meta message job keeps its own 3 attempts with exponential backoff and the failed set (`queues/meta-queue.ts:13-14`, sad §6 «Customer message creates or updates a conversation»); its contract is unchanged.

## Schema registry

- Registry: none in the repo. The canonical payload types are `SellerEvent` (`apps/api/src/services/events.ts:10`) and the dashboard's `types.ts`, plus `MessageSender` / `PauseReason` in this feature's `openapi.yaml`.
- Validator: none detected (event payloads are not validated today).
