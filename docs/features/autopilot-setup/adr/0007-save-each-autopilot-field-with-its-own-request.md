---
status: Accepted
owner: "Oleksii B"
reviewers: ["Tech Lead"]
updated_at: "2026-10-31"
feature_size: "M"
ticket: "roadmap step 1 — autopilot-setup"
---

# 0007 — Save each Autopilot field with its own request

- **Status:** Accepted
- **Date:** 2026-10-31
- **Deciders:** Oleksii B (owner), design session

## Context

Today every settings card goes through one `PUT /api/seller/settings` (`apps/api/src/routes/seller.ts:213`) behind one `<form>` (`SettingsView.tsx:650`), and one failing check rejects every change. The Autopilot card must save and be checked independently of the other cards (AC-18), and inside the card the switch and each file link are saved on their own, so a failing link blocks neither the switch nor the other link (AC-11).

## Decision drivers

- AC-11, AC-18: per-field and per-card independence.
- spec §6 latency: ≤ 1 s p95 without a link change, ≤ 5 s with one.
- AC-13: saving without changing a link must not re-check it.

## Considered options

1. **One request per field** — a new route file `apps/api/src/routes/autopilot.ts` with one read of the card state and separate change requests for the switch, the Stock Sheet link and the Terms Doc link; the card's Save sends only the changed fields, in parallel.
2. **One partial-update request with per-field results** — one change request accepts any subset of the three fields, saves each separately inside, and returns a result per field plus the card state.

## Decision outcome

**Chosen:** Option 1. Separate requests are separate transactions, so independence holds by construction, a switch change never waits for Google, and an unchanged link is simply not sent (AC-13). Option 2 needs a partial-success response shape (which status code when one field fails?) and a matching demo mock.

## Consequences

**Positive**
- Each handler is small and follows the existing route precedent (JWT → zod → Drizzle write); the other settings cards and `PUT /api/seller/settings` are untouched.
- Each field's error is shown next to that field.

**Negative**
- Up to three requests per Save click; the card must merge the results and re-read its state.
- Three demo-mode branches in `client.ts` instead of one.

**Neutral**
- Paths, verbs and payloads are fixed by the `api` stage.

## Links

- Spec: [[../spec.md]] AC-11, AC-13, AC-18, §6
- SAD: [[../sad.md]] §4, §5
- Related ADR: [[0006-check-links-via-public-export-of-parsed-file-id]]
