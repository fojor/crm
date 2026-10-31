---
status: Accepted
owner: "Oleksii B"
reviewers: ["Tech Lead"]
updated_at: "2026-10-31"
feature_size: "M"
ticket: "roadmap step 1 — autopilot-setup"
---

# 0002 — Evaluate the bot-may-speak rule at decision time

- **Status:** Accepted
- **Date:** 2026-10-31
- **Deciders:** Oleksii B (owner), design session

## Context

The bot may speak in a conversation only while Autopilot is on, the Shop's Instagram account is connected, the Shop may use Autopilot (release stage + early access, ADR-0005) and the conversation is not paused (spec §1, AC-01..AC-05b). This slice fixes the rule; roadmap step 2's bot consults it before every reply and step 3's takeover changes its inputs. The choice is whether the answer is computed from the source rows each time or stored ready-made per conversation.

## Decision drivers

- spec §6 Accuracy: «0 of N conversations count as active for the bot once "off" is confirmed».
- AC-03: new and never-paused conversations are active without any Seller action.
- AC-04: switching Autopilot never clears a pause; AC-05b: reconnecting Instagram restores the bot without touching the switch.
- §1 QG-1 Accuracy of the bot-may-speak rule.

## Considered options

1. **Compute at decision time** — one function `canBotSpeak(shop, conversation)` in `apps/api/src/services/autopilot.ts` reads the current `sellers` and `conversations` rows; nothing «active» is stored.
2. **Store a per-conversation `bot_active` flag** — bulk-updated when Autopilot is switched or Instagram is (dis)connected.

## Decision outcome

**Chosen:** Option 1. «Off» takes effect at the commit of one Shop row, so the 0-of-N target holds by construction; new conversations are active because «not paused» is the default; neither switching nor reconnecting touches conversation rows, so AC-04 and AC-05b need no extra logic. Option 2 needs a bulk update across every conversation of the Shop, races with conversations created during that update, and still needs a separate pause field to satisfy AC-04.

## Consequences

**Positive**
- One definition of the rule, unit-testable as a pure function over two rows; the §6 Accuracy test is a direct assertion over N conversations.
- Switching is a single-row write — fits the ≤ 1 s p95 save target.

**Negative**
- Every bot decision costs one extra light read of the Shop row (already loaded by the message path in `meta-worker.ts`).
- Roadmap step 2 must call `canBotSpeak` again immediately before sending, not only before a long LLM generation, or an «off» that lands mid-generation leaks one reply.

**Neutral**
- If a materialized flag is ever needed for performance, it can be derived from this function later without changing its callers.

## Links

- Spec: [[../spec.md]] AC-01..AC-05b, §6 Accuracy
- SAD: [[../sad.md]] §4, §6
- Related ADR: [[0003-record-pause-as-nullable-reason]], [[0005-gate-autopilot-by-rollout-stage-and-shop-admission]]
