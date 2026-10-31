---
status: Accepted
owner: "Oleksii B"
reviewers: ["Tech Lead"]
updated_at: "2026-10-31"
feature_size: "M"
ticket: "roadmap step 1 — autopilot-setup"
---

# 0005 — Gate Autopilot by a rollout stage and per-Shop admission, enforced by the API

- **Status:** Accepted
- **Date:** 2026-10-31
- **Deciders:** Oleksii B (owner), design session

## Context

The slice is hidden until Autopilot is released with roadmap step 2, then shown only to Shops admitted to early access, and only once opened to all Sellers does it appear in demo mode (AC-07). Before release it is verified on staging only. The owner admits Shops by hand (spec §8 default). A Shop outside early access sending the change directly must be denied (spec §6.1 abuse case).

## Decision drivers

- AC-07 and the §6.1 «early-access bypass» abuse case — the server decides, never only the UI.
- §2 Organisational: no new paid or account-bound services (rules out a hosted feature-flag service).
- AGENTS.md simplicity: no speculative generality.

## Considered options

1. **Rollout stage in env + a per-Shop admission column** — `AUTOPILOT_ROLLOUT = off | early_access | all` per environment (production `off`, staging `early_access`), plus a boolean admission column on `sellers` (ADR-0004) set by the owner's admin script.
2. **A generic `feature_access(seller_id, feature)` table** — reusable for the future paid subscription and other features, with the release stage still needed separately.

## Decision outcome

**Chosen:** Option 1. The API computes one `available` value — stage `all`, or stage `early_access` and the Shop admitted — returns it with the Autopilot settings, refuses every Autopilot change when it is false, and leaves AI labels and pause markers out of chat payloads; the dashboard renders nothing Autopilot-related when it is false. Demo mode, which never calls the API, follows a dashboard build variable that is only switched on for stage `all`. Option 2 adds a table and a lookup for a single feature and still needs the stage.

## Consequences

**Positive**
- One environment variable is both the release switch and the kill switch; no new service.
- The bypass abuse case is closed in the API, independent of the UI.

**Negative**
- Changing the stage means redeploying/restarting the API in Coolify; the dashboard demo flag means a Pages rebuild.
- `available` becomes an input of `canBotSpeak` (ADR-0002) — forgetting it there would let the step-2 bot speak in a non-admitted Shop.

**Neutral**
- The future paid subscription can replace the admission column with its own entitlement without changing callers of `available`.

## Links

- Spec: [[../spec.md]] AC-07, §6.1, §8 (early access)
- SAD: [[../sad.md]] §4, §8
- Related ADR: [[0002-evaluate-bot-may-speak-rule-at-decision-time]], [[0004-store-autopilot-settings-on-sellers-row]]
