---
status: Draft
owner: "Oleksii B"
updated_at: "2026-10-30"
depth: "medium"
---

# Idea brief — autopilot

## 1. Raw idea

> I want to add a new feature - Autopilot. Seller can enable it in settings of dashboard app. This functional enables AI bot that can talk with customers in chats, check order statuses, create bills. A seller when enable the bot in settings also can provide link to google sheet with all stocks, and link to google doc with terms of delivery and refund, so the bot will be able to answer on such questions as well

## 2. Problem

The owner reports that sellers who sell through Instagram Direct (owner-reported, observation basis and frequency not stated) face all of these:

- Replies are slow, and nobody answers at night or on weekends.
- A large share of incoming messages are repeat questions: "is it in stock?", "how does delivery work?", "what about refunds?".
- Buyers who are ready to purchase are lost because no bill reaches them in time.

Desired observable outcome: customer questions get answered and bills get sent without the seller being present. Success metrics are not agreed yet (see §8).

## 3. Users

- **Seller.** Owner or operator of a small or medium Instagram shop who uses the dashboard (owner-reported). Turns Autopilot on, links the stock/price Google Sheet and the delivery/refund Google Doc, chooses the bill autonomy mode and the amount cap, and steps into chats. Replies both from the dashboard and from the native Instagram app (owner-reported).
- **Customer.** Writes to the shop in Instagram Direct. Asks about stock, price, delivery, refunds and order status, and receives bills (payment links) (owner-reported).
- Staff roles beyond the seller (several operators per shop) have not been discussed. Unknown.

## 4. Why now

No external trigger or deadline (owner-reported). The owner plans for Autopilot to become part of a future paid subscription (owner-reported), which makes it a monetization driver rather than an urgent fix. Subscription pricing and tiers are not defined.

## 5. Out of scope

Agreed exclusions:

- **The bot never writes to the seller's Google Sheet.** Stock is read-only for the bot and the seller updates quantities by hand (owner decision). Overselling the last unit is an accepted consequence.
- **No product catalog or stock tracking inside the CRM.** The Google Sheet replaces both. This is consistent with the existing exclusions in `PROJECT_SPEC.md:46-47`.

Existing constraints to keep (source-verified):

- Bot messages go out through the existing Meta Send API path with `messaging_type: 'RESPONSE'` (`apps/api/src/services/meta.ts:118`). Meta's 24h messaging-window rules apply.
- Bot messages are marked `AI_AGENT` and shown to the seller as such (`packages/db/src/schema.ts:16`, `PROJECT_SPEC.md:357`).
- Autopilot can be paused per conversation (`conversations.isAutopilotEnabled`, `schema.ts:71`).

## 6. Risks

1. **Weakest assumption: the AI reads correct prices from a sheet in any layout.** In autonomous mode a misread price becomes a real charge. After payment the existing pipeline automatically creates a Nova Poshta waybill and, when enabled, a Checkbox fiscal receipt at the stored amount. Nothing in the product can reverse these: there is no Monobank refund method and `createReturnReceipt` is never called. The owner's mitigation is a seller-set amount cap for autonomous bills. Residual risk the owner accepts: wrong prices below the cap, especially underpricing, still go through payment, fiscalization and shipping without review. Reversibility is low and the fix happens by hand in the external cabinets.
2. **Takeover detection.** Sellers also reply from the native Instagram app. Those replies reach the CRM only as Meta echoes, and today's echo handling stores every unmatched echo as `SELLER` and matches only against `SELLER` messages. If bot messages can't be reliably told apart from human echoes, then one of two things happens:
   - the bot pauses itself after its own first reply, or
   - the bot keeps talking, or sends a second bill, over the seller.
3. **24h messaging window in approval mode.** `isWithin24hWindow` is never set to false. A failed invoice send is logged but still shows as a sent bill card with a DRAFT order. A bill drafted on Friday night and approved on Monday may never reach the customer, with nothing in the UI saying so. This affects exactly the night/weekend case the feature targets.
4. **No baseline for the problem.** The repo has no data on reply latency or lost buyers, and success metrics are not agreed, so the improvement can't be observed yet.
5. **Unit economics.** LLM cost per seller versus a future subscription price is unknown.

Critique: independent `sdd:devils-advocate` (interview mode) run on 2026-10-30. I re-checked its key code claims myself. It did not verify external Meta, Checkbox or Monobank policies and APIs.

Evidence ledger:

| Claim / question | Class | Source / origin | Finding / limit |
| --- | --- | --- | --- |
| Autopilot was already planned as a post-MVP backlog item | source-verified | `PROJECT_SPEC.md:45`, §10 (lines 322–360) @ f69cb28 | Backlog: autonomous consultations, intent detection, payment-link tool, handover to a human. |
| Data model already has hooks for this | source-verified | `packages/db/src/schema.ts:16,70-71` @ f69cb28 | `AI_AGENT` sender type, `isAutopilotEnabled`, `isWithin24hWindow`. No bot logic yet. |
| The MVP excludes a catalog and stock tracking | source-verified | `PROJECT_SPEC.md:46-47` @ f69cb28 | The Google Sheet stands in for them. |
| Sellers suffer slow replies, repeat questions and lost buyers | owner-reported | interview, 2026-10-30 | No observation source or frequency given. Not visible in repo data. |
| Bills accept any positive amount and are not checked against anything | source-verified | `apps/api/src/routes/conversations.ts:14,479` @ f69cb28 | Critic-reported, path checked. |
| Payment success automatically triggers the waybill and fiscal receipt | source-verified | `apps/api/src/routes/webhooks.ts:145-169`; `apps/api/src/queues/order-worker.ts:104-171` @ f69cb28 | The amount in the payload is not compared with `order.amount`. There is no `reversed` handling. |
| No in-product reversal exists | source-verified | `apps/api/src/services/checkbox.ts:280` (only caller is a unit test) @ f69cb28 | The Monobank service has no refund method. |
| The 24h window flag is never cleared | source-verified | `apps/api/src/queues/meta-worker.ts:185,198` @ f69cb28 | Set to true on every inbound item, including echoes. |
| Echo handling can't tell bot messages from human ones | source-verified | `apps/api/src/queues/meta-worker.ts:222-267` @ f69cb28 | Matches only the last 5 `SELLER` messages within 120s. |
| Sellers reply from the Instagram app too | owner-reported | interview, 2026-10-30 | |
| Autopilot will be part of a paid subscription | owner-reported | interview, 2026-10-30 | Plan not defined. |

## 7. Recommendation

Owner decisions (2026-10-30):

- **Bill autonomy is a per-shop setting.** Each seller chooses one of two modes: the bot sends payment links on its own, or the bot drafts the bill and the seller approves it before it is sent.
- **Prices come from the seller's Google Sheet.** The same sheet also gives availability.
- **Sellers link any sheet layout and the AI interprets it.** The owner chose this over the recommended fixed template.
- **Stock is read-only for the bot.** Overselling the last unit is accepted.
- **Autonomous bills have a seller-set amount cap.** Above the cap the bot falls back to approval mode. This is the owner's answer to the critic's wrong-price finding, chosen over holding AI orders after payment, accepting the risk as is, or revisiting the sheet format.
- **Takeover must also work for replies sent from the native Instagram app,** not only from the dashboard.

Direction: an opt-in, per-shop Autopilot that handles these through the existing Direct, order and invoice flows:

- answering stock, price, delivery and refund questions from the seller's linked Sheet and Doc;
- order-status questions;
- sending bills.

Bills go out autonomously up to the cap, or with seller approval. The seller can take over at any time, and AI messages stay labelled.

Intended observable result: customers get answers and bills at night and on weekends without the seller.

Main tradeoff: easy onboarding (any sheet layout, no catalog) in exchange for a residual risk of wrong prices below the cap, which flow into fiscal receipts and shipments that can't be reversed in-product.

Credible alternatives the owner rejected: a required sheet template or column mapping (rejected because of onboarding friction); holding the waybill and receipt for AI orders until the seller confirms.

Proposed (not yet owner-confirmed): handle the 24h window failure (risk 3) and reliable bot/human echo distinction (risk 2) as explicit requirements in `specify`.

Outcome: ready-for-specify. The owner accepted the direction and the residual below-cap price risk on 2026-10-30.

Next action: `/sdd:specify autopilot`.

## 8. Open questions

| Question | Consequence | Blocking? | Verification action | Owner |
| --- | --- | --- | --- | --- |
| What are the success metrics and their baseline (reply time, share of chats handled by the bot, night bills, chat-to-payment conversion)? | Without them, success can't be observed and the subscription value can't be shown | Nonblocking for the brief; must be settled in `specify` §KPIs | Define the metrics in `specify`; measure the current reply latency from `messages` timestamps before launch | Oleksii B |
| How are the Sheet and Doc accessed (public link vs Google sign-in) and how fresh must the data be? | Affects privacy, setup steps and how stale stock or prices can get | Nonblocking | Decide in `specify`/`design` | Oleksii B |
| What should happen when an approved bill falls outside the 24h window, and how should a failed send show? | Night and weekend bills can be lost silently | Nonblocking; must be a requirement | Specify the behaviour; check Meta's current messaging policy and tags | Oleksii B |
| What LLM cost per seller is acceptable under the future subscription? | Profitability of the paid tier | Nonblocking | Estimate tokens per conversation in `design`; set subscription pricing separately | Oleksii B |
| Which languages must the bot reply in? Is AI disclosure to customers required? | Answer quality, and compliance with Meta policy | Nonblocking | Check Meta's automated-messaging policy; owner to decide on languages | Oleksii B |
| Can a shop have staff roles beyond the seller? | Who can take over and who approves bills | Nonblocking | Owner to confirm | Oleksii B |
