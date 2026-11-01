---
status: Accepted
owner: "Oleksii B"
reviewers: ["Tech Lead", "Security Lead"]
updated_at: "2026-10-31"
feature_size: "M"
ticket: "roadmap step 1 — autopilot-setup"
---

# 0006 — Check Google links by fetching the public export of a parsed file id

- **Status:** Accepted
- **Date:** 2026-10-31
- **Deciders:** Oleksii B (owner), design session

## Context

When a Seller adds or changes the Stock Sheet or Terms Doc link, the system must tell, inside the save request, whether the file can be fetched without Google sign-in (AC-09, AC-10), is not shared (AC-11), or could not be checked right now (AC-11b), and must reject anything that is not a native Google Doc/Sheet (AC-12). This is the first place the servers fetch an address supplied by a user (spec §6.1 SSRF abuse case), and roadmap steps 2 and 4 will read the same files' content. The check is synchronous: the spec allows no «checking…» state, so a background job is not an option. §2 rules out a Google Cloud project, hence the Drive API.

## Decision drivers

- spec §6.1: «The system reads only Google Docs and Google Sheets addresses, never anything else a Seller pastes»; a non-Google or internal address is refused before any request.
- spec §6 latency: p95 ≤ 5 s for a save that changes a link, check included.
- spec §6.1: at most 10 link checks per minute per Shop.
- §2: no new paid or account-bound services.

## Considered options

1. **Fetch the public export of a parsed file id** — parse the pasted link with a strict pattern, extract the file id, build `https://docs.google.com/document/d/<id>/export?format=txt` or `https://docs.google.com/spreadsheets/d/<id>/export?format=csv` server-side, GET it with redirects disabled.
2. **Probe the public view page of a parsed file id** — same parsing, but GET the HTML view page and treat a redirect to sign-in as «not shared».

## Decision outcome

**Chosen:** Option 1. The outbound address is always built by the system from a validated id, so SSRF is closed by construction (the pasted string is never fetched). The export endpoint is the same one the bot will read in steps 2/4, so «readable» means what the bot needs. Mapping:

| Outcome | Condition |
|---|---|
| readable (store link + check time) | `200` within the timeout |
| not shared (AC-11 instructions) | redirect to Google sign-in, `401`, `403`, `404` |
| could not check now (AC-11b) | timeout (~4 s budget), network error, `429`, `5xx`, or the Shop's 10-per-minute counter exhausted |
| wrong kind (AC-12, no request made) | host is not `docs.google.com`, path is not `/document/d/<id>` (Terms Doc) or `/spreadsheets/d/<id>` (Stock Sheet), `/d/e/…` «published to the web», or a `drive.google.com/file/…` link |

> **Amendment 2026-11-01 (review S1):** observed live, a shared file answers `307 → https://*.googleusercontent.com/...` rather than `200`. A redirect over `https` to a host ending in `.googleusercontent.com` maps to **readable** and is not followed (the fixed-host, id-only rule stays). A redirect to Google sign-in stays **not shared**; any other redirect is **could not check now**. Links with an account-switcher segment (`/document/u/<n>/d/<id>`, `/spreadsheets/u/<n>/d/<id>`) are accepted by the parser (review S4).

Only the first kilobytes of the body are read; the content is never stored or judged in this slice. The per-Shop counter is a Redis key with a 60 s expiry; if Redis is unavailable the check answers «could not check now» rather than skipping the limit.

## Consequences

**Positive**
- No credentials, no Google Cloud project, no stored tokens.
- One service class (`apps/api/src/services/google-files.ts`, per the repo's integration pattern) reused by later steps for reading content.

**Negative**
- Relies on Google's unauthenticated export behaviour, which is not a documented API and may change or throttle; the status codes above must be confirmed by a spike before `tasks`.
- An uploaded Excel file opened in Google Sheets also has a `/spreadsheets/d/<id>` address; whether its export fails (so AC-12 still holds) is unverified — see §11.

**Neutral**
- Moving to the Drive API later only swaps the fetch inside the service class; callers and stored data stay the same.

## Links

- Spec: [[../spec.md]] AC-09..AC-12, AC-11b, §6, §6.1
- SAD: [[../sad.md]] §4, §6, §8
- Related ADR: [[0007-save-each-autopilot-field-with-its-own-request]]
