---
status: living
updated_at: "2026-11-01"
---

# Roadmap — crm (inDirect) · Autopilot

> **A decomposition, not a promise.** The overall idea broken into incremental steps: what each
> step is, where it comes from, how big it is — or that nobody has looked at it yet — and in which
> order, and parallel lanes, we walk them. **No dates** (except shipped history), **no scores** —
> order is the prioritization. The *solution* for any step lives in its `docs/features/<slug>/`
> spec, not here.

## Destination

A seller who turns on Autopilot has an AI bot that answers Instagram Direct customers about stock, price, delivery, refunds and order status from the seller's own Sheet and Doc and sends bills (on its own up to a cap, or after approval), while the seller can take over at any moment — so customers are served at night and on weekends without the seller.

## Steps

| # | Step | Source | Size | Status |
|---|---|---|:---:|---|
| 1 | Autopilot setup — the seller turns Autopilot on per shop in dashboard settings, links the Sheet and the Doc, AI-authored messages render with an AI label, and paused conversations show a pause icon with their reason → [spec](features/autopilot-setup/spec.md) | `docs/idea-brief.md` §1 Raw idea; §5 Out of scope (existing constraints) | M | shipped |
| 2 | Delivery & refund answers — with Autopilot on, the bot answers delivery/refund questions in Direct from the linked Doc; with no source it tells the customer a manager will reply and pauses the conversation as «needs a person»; its own Meta echoes are recognised as `AI_AGENT`, not duplicated as seller messages | `docs/idea-brief.md` §7 Recommendation; §6 Risks (risk 2) | L | idea |
| 3 | Seller takeover — the bot pauses a conversation when the seller replies from the dashboard or the native Instagram app; the seller can resume it per conversation | `docs/idea-brief.md` §7 Recommendation; §6 Risks (risk 2) | M | idea |
| 4 | Stock & price answers — the bot answers availability and price questions from the linked Sheet in any layout (read-only) | `docs/idea-brief.md` §7 Recommendation | M | idea |
| 5 | Order-status answers — the bot answers "where is my order" from the customer's existing orders | `docs/idea-brief.md` §7 Recommendation | S | idea |
| 6 | Bills — per-shop bill autonomy: the bot drafts bills for seller approval, or sends them on its own up to a seller-set cap (above it → approval); the 24h messaging window is tracked and a failed send shows as failed, not as a sent bill | `docs/idea-brief.md` §7 Recommendation; §6 Risks (risks 1, 3) | L | idea |
| 7 | Autopilot in a paid subscription → see [Not yet specified](#not-yet-specified) | `docs/idea-brief.md` §4 Why now | fog | idea |
| 8 | Independent settings cards — the remaining settings cards (Instagram, Monobank, Checkbox, Nova Poshta, …) each save and are checked on their own, so one failing check no longer rejects the whole settings page | [`features/autopilot-setup/spec.md`](features/autopilot-setup/spec.md) §1 Traceability (settings forms) | S | idea |

## Not yet specified

| Area | What we'd have to learn | Blocks | How it gets sharpened |
|---|---|:---:|---|
| Paid subscription packaging | Tiers, pricing, what is gated behind the plan, and whether LLM cost per seller fits under it (no subscription or billing for sellers exists today) | 7 | A conversation with the owner on the plan, after the cost prototype (D5) gives a per-conversation cost |

## Out of scope

- The bot writing to the seller's Google Sheet — stock is read-only for the bot; overselling the last unit is accepted (brief §5).
- A product catalog or stock tracking inside the CRM — the Google Sheet replaces both (brief §5, `PROJECT_SPEC.md:46-47`).
- In-product refunds / reversal of receipts and waybills for wrong-price bills — the owner accepted the residual below-cap price risk; fixes happen by hand in external cabinets (brief §6 risk 1, §7).
- A required sheet template or column mapping — rejected for onboarding friction (brief §7).

## Open decisions

| # | Question | Type | Owner | Blocks |
|---|---|:---:|:---:|:---:|
| D2 | What happens to a bill approved after the customer's 24h window? Bots cannot send outside it; the 7-day `HUMAN_AGENT` tag is described only for manual human replies ([IG Messaging API](https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/messaging-api)). Is a seller's approval click a "manual reply", or does the bill expire / ask the seller to resend? | grilling | human | 6 |
| D3 | Does the bot disclose it is automated to customers, and in which languages does it reply? Meta requires disclosure where local law requires it and recommends it otherwise ([Messenger policy](https://developers.facebook.com/docs/messenger-platform/policy/policy-overview)) | grilling | human | 2 |
| D4 | Success metrics and their baseline (reply time, share of chats handled by the bot, night bills, chat-to-payment conversion) | grilling | human | — |
| D5 | LLM cost per conversation/seller, and whether the model reads prices reliably from arbitrary sheet layouts | prototype | agent | 4, 6, 7 |
| D6 | Can a shop have staff roles beyond the seller (who takes over, who approves bills)? | grilling | human | 3, 6 |

## Decisions so far

- The Sheet and Doc are link-shared («anyone with the link»), no Google sign-in (D1, 2026-10-31) → [`features/autopilot-setup/spec.md` §1](features/autopilot-setup/spec.md#1-context)
- Autopilot is opt-in per shop; bill autonomy is a per-shop setting (autonomous vs approval) → [`docs/idea-brief.md` §7](idea-brief.md#7-recommendation)
- Prices and availability come from the seller's Google Sheet, any layout, AI-interpreted; read-only → [`docs/idea-brief.md` §7](idea-brief.md#7-recommendation)
- Autonomous bills have a seller-set amount cap; above it the bot falls back to approval → [`docs/idea-brief.md` §7](idea-brief.md#7-recommendation)
- Takeover must work for replies from the native Instagram app, not only the dashboard → [`docs/idea-brief.md` §7](idea-brief.md#7-recommendation)
- Bot messages go through the existing Meta Send API path and are labelled `AI_AGENT` → [`docs/idea-brief.md` §5](idea-brief.md#5-out-of-scope)

## Dependency graph

```mermaid
flowchart LR
  s1["1 · Autopilot setup"] -->|settings + Doc link + AI label the bot needs| s2["2 · Delivery & refund answers"]
  s2 -->|takeover must tell bot echoes from human ones| s3["3 · Seller takeover"]
  s2 -->|rides the bot reply pipeline| s4["4 · Stock & price answers"]
  s2 -->|rides the bot reply pipeline| s5["5 · Order-status answers"]
  s4 -->|bill amount comes from sheet prices| s6["6 · Bills"]
  s3 -->|no bot bill over the seller's head| s6
  s1 -->|same settings page, card-split pattern| s8["8 · Independent settings cards"]
  s7["7 · Paid subscription (fog)"]
```

## Execution path

| Wave | Steps | Zone per step (why parallel-safe) | Unlocks |
|:---:|---|---|---|
| 1 | 1 | 1: `packages/db/src/schema.ts`, `apps/api/src/routes/seller.ts`, `apps/dashboard/src/components/settings/SettingsView.tsx`, `apps/dashboard/src/components/chats/ActiveChat.tsx` | 2 |
| 2 | 2 ∥ 8 | 2: `apps/api/src/services/autopilot` (new), `apps/api/src/queues/autopilot-worker.ts` (new), `apps/api/src/queues/meta-worker.ts` · 8: `apps/dashboard/src/components/settings/SettingsView.tsx`, `apps/api/src/routes/seller.ts` (disjoint from 2) | 3, 4, 5 |
| 3 | 3 ∥ 4 ∥ 5 | 3: `apps/api/src/queues/meta-worker.ts` echo handling + `apps/dashboard/src/components/chats/ActiveChat.tsx` · 4: `apps/api/src/services/autopilot/sheet` (new) · 5: `apps/api/src/services/autopilot/order-status` (new) (disjoint files; 4 and 5 only add a tool each to the autopilot core) | 6 |
| 4 | 6 | 6: `apps/api/src/routes/conversations.ts` invoice path, `apps/api/src/queues/meta-worker.ts` 24h window, `apps/api/src/services/autopilot/bills` (new), bill card in `ActiveChat.tsx`, cap/mode in `SettingsView.tsx` | — |

## Shipped

| Step | Shipped | Link |
|---|---|---|
| 1 · Autopilot setup | 2026-11-01 | [changelog](features/autopilot-setup/CHANGELOG.md) |
