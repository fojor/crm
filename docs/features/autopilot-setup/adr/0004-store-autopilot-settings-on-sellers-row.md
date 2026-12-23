---
status: Accepted
owner: "Oleksii B"
reviewers: ["Tech Lead"]
updated_at: "2026-10-31"
feature_size: "M"
ticket: "roadmap step 1 — autopilot-setup"
---

# 0004 — Store Autopilot settings as columns on the sellers row

- **Status:** Accepted
- **Date:** 2026-10-31
- **Deciders:** Oleksii B (owner), design session

## Context

A Shop is one `sellers` row (CONTEXT.md «Shop»; `packages/db/src/schema.ts:27`). The slice adds the Autopilot switch, the early-access admission (ADR-0005) and, per linked file (Stock Sheet, Terms Doc), its link, its Google file id and the time of its last readable check. Every earlier integration (Checkbox, Monobank, Nova Poshta) stored its settings as columns on `sellers`.

## Decision drivers

- §2 Conventions: follow the repo's precedent («a new external integration … per-seller credentials as columns on `sellers`», `architecture-map.md`).
- ADR-0002: `canBotSpeak` reads the Shop row on every bot decision — fewer joins is better.
- spec §6 latency ≤ 1 s p95 for a save without a link change.

## Considered options

1. **Columns on `sellers`** — about eight new columns (switch, admission, and link + file id + checked-at for each file).
2. **A separate 1:1 table `shop_autopilot`** keyed by `seller_id`, holding every Autopilot field now and in steps 2–6.

## Decision outcome

**Chosen:** Option 1. It matches the existing pattern, keeps `canBotSpeak` a read of a row the message path already loads, and avoids create-on-first-use logic for a missing 1:1 row. The cost — a wider `sellers` table — is acceptable for one feature's handful of fields.

## Consequences

**Positive**
- No new table, no join, no missing-row case; `GET /api/seller/settings` already loads the row.

**Negative**
- `sellers` grows to ~30 columns, and the two file blocks repeat the same three-column shape.
- Later Autopilot steps (bill cap, file-content cache) will push the same question again; moving to a 1:1 table then is a data migration.

**Neutral**
- «Link status» is derived, not stored as a separate enum: a link with a check time is «readable», no link is «not linked» (AC-11b: no other states exist). Exact names/types are `data-model`'s.

## Links

- Spec: [[../spec.md]] AC-01, AC-09..AC-14, §6.1
- SAD: [[../sad.md]] §4, §5
- Related ADR: [[0002-evaluate-bot-may-speak-rule-at-decision-time]], [[0005-gate-autopilot-by-rollout-stage-and-shop-admission]]
