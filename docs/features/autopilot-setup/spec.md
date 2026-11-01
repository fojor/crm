---
status: Draft
owner: "Oleksii B"
reviewers: ["Tech Lead", "Security Lead"]
updated_at: "2026-10-31"
feature_size: "M"
---

# Spec — autopilot-setup

> **Glossary:** [CONTEXT](../../../CONTEXT.md)
> **Reference module / docs / channels used:** [`docs/idea-brief.md`](../../idea-brief.md) §2–§8 · [`docs/roadmap.md`](../../roadmap.md) step 1, D1/D3/D4/D6 · [`docs/architecture-map.md`](../../architecture-map.md) (reflects e4bac10) · [`PROJECT_SPEC.md`](../../../PROJECT_SPEC.md) §10.1

## 1. Context

Sellers who run a Shop through Instagram Direct answer slowly, nobody answers at night or on weekends, most incoming messages repeat the same stock, delivery and refund questions, and Customers who are ready to buy are lost because no bill reaches them in time (owner-reported, brief §2). Autopilot is the planned answer: an AI bot that answers Customers from the Seller's own files. This spec covers only its first slice, roadmap step 1: the Seller prepares a Shop for Autopilot, and the dashboard can show what the bot wrote and where it is paused.

There is no external deadline. The owner plans Autopilot as part of a future paid subscription (brief §4), and every later roadmap step (bot answers, takeover, stock answers, order status, bills) builds on the settings and rules fixed here.

The committed approach: a Shop-level Autopilot switch in dashboard settings, plus an optional Stock Sheet link and an optional Terms Doc link. Both are files the Seller shares as «anyone with the link can view». The system checks each link when it is added or changed and shows its Link status. «Readable» means only that the system fetched the file without signing in to Google; the content itself (empty, several tabs, any layout) is not judged in this slice — the bot judges it in steps 2 and 4. The bot may speak in a conversation only while Autopilot is on and that conversation is not paused. The dashboard shows an AI label on bot-written messages and a pause icon with its reason on Paused conversations. This slice owns how a message is recorded as bot-written and how a conversation's pause and its reason are recorded; roadmap steps 2 and 3 only start setting them. The whole slice stays hidden from Sellers until the bot can actually answer (roadmap step 2).

Traceability:
- Owner decisions reused from brief §7: Autopilot is opt-in per Shop; the Stock Sheet is read-only, in any layout; bot messages stay labelled. The constraints in brief §5 are kept: bot messages are sent through the existing Direct path and recorded as AI-authored; a conversation can be paused on its own.
- Roadmap D1 resolved here (2026-10-31): files are read through «anyone with the link» sharing, without Google sign-in.
- Owner decisions from this interview (2026-10-31): both files are optional, and without a source the bot must not invent an answer — it tells the Customer a manager will check and reply later, and pauses that conversation with reason «needs a person» (behaviour built in step 2; this slice only shows the state); Autopilot covers every existing and new conversation except Paused ones; switching Autopilot off and on keeps pauses; links are checked only when added or changed; the slice is hidden until step 2 ships.
- `PROJECT_SPEC.md` §10.1 agrees on the two levels (Shop switch, per-conversation pause), the 🤖 label and handover-by-pause. It also mentions scheduled activation (non-working hours only), which is a non-goal here (§3).
- Settings forms (owner decision, 2026-10-31): the Autopilot card saves and is checked independently of the other settings cards (AC-18). Today the whole settings page is one form and one failing check rejects every change; splitting the remaining cards is a separate roadmap step.
- Availability (owner decision, 2026-10-31): the 99.5% target in §6 needs an external uptime monitor, which the project does not have yet — a new requirement for design.
- Failure modes from the `devils-advocate` pass (2026-10-31) shaped §5: today every new conversation is created with the bot off, chat history and live updates show every non-Customer message as the Seller's, and one failing check blocks the whole settings save.

## 2. Goals

- A Seller can prepare a Shop for Autopilot in one place in settings, without help, and sees whether each linked file can be read.
- Before the bot sends its first reply, the rule for where it may speak is fixed and visible: Autopilot on, and the conversation not paused. Later steps inherit a defined state instead of an ambiguous one.
- A Seller can always tell bot-written messages and Paused conversations apart from their own work in the chat.

## 3. Non-goals

- **The bot answering anything.** Replies, the «a manager will check» fallback and self-pausing are roadmap step 2. This slice only stores the settings and shows the states.
- **Pausing or resuming a conversation by hand.** That is roadmap step 3 (takeover). This slice shows a pause that something else set.
- **Private files through Google sign-in.** The owner chose link sharing for the lower setup friction. Sign-in would also need Google's app verification and stored access tokens.
- **Scheduled Autopilot (nights or weekends only)** from `PROJECT_SPEC.md` §10.1. Nobody has asked for it yet; on/off covers the brief's outcome.
- **Bill autonomy and the amount cap.** Those are roadmap step 6.
- **Availability targets for the rest of the product.** The §6 availability row covers only the Autopilot settings and chat history surfaces; a product-wide SLO is not set here.
- **Re-checking links in the background after they are saved.** Link status shows the last check only. A fresher signal comes when the bot reads the files itself (steps 2 and 4).

## 4. User stories

The Customer role has no story in this slice: nothing a Customer sees changes until the bot starts answering. Whether the bot discloses itself to Customers (roadmap D3) is decided with roadmap step 2.

### US-01: Turn Autopilot on and off

**As a** Seller
**I want** to turn Autopilot on and off for my Shop
**So that** the bot may answer Customers when I am not there, and stops when I say so

### US-02: Link the Terms Doc

**As a** Seller
**I want** to link my Terms Doc
**So that** the bot can answer delivery and refund questions from my own terms

### US-03: Link the Stock Sheet

**As a** Seller
**I want** to link my Stock Sheet
**So that** the bot can later answer availability and price questions from my own sheet

### US-04: See each file's Link status

**As a** Seller
**I want** to see the Link status of each linked file
**So that** I know whether the bot can read it and when that was last checked

### US-05: Recognise bot-written messages

**As a** Seller
**I want** bot-written messages to carry an AI label
**So that** I always know what the bot said on my behalf and what I wrote myself

### US-06: See where the bot is paused

**As a** Seller
**I want** every Paused conversation to show a pause icon with its reason, with «needs a person» standing out
**So that** I can see where the bot is silent and which Customers are waiting for a person, even while Autopilot is off

## 5. Acceptance criteria

### AC-01 (US-01) — happy path

**Given** a Seller whose Shop has its Instagram account connected and Autopilot off
**When** the Seller turns Autopilot on
**Then** the system records Autopilot as on for the Shop, settings show it as on, and the bot is allowed to speak in every conversation that is not paused

### AC-02 (US-01) — happy path

**Given** a Seller whose Shop has Autopilot on
**When** the Seller turns Autopilot off
**Then** the system records Autopilot as off, settings show it as off, and the bot is allowed to speak in no conversation

### AC-03 (US-01) — domain invariant

**Given** a Shop with Autopilot on
**When** a Customer starts a new conversation, or writes in an existing conversation that was never paused
**Then** that conversation counts as active for the bot without any action from the Seller — the invariant «a conversation is active unless paused». Every conversation that exists when this slice is released starts as not paused; today's per-conversation «bot off» value is not carried over as a pause

### AC-04 (US-01) — domain invariant

**Given** a Shop with three Paused conversations
**When** the Seller turns Autopilot off and later on again
**Then** those three conversations stay paused with the same pause reasons and every other conversation is active — the invariant «switching Autopilot never clears a pause»

### AC-05 (US-01) — cross-context

**Given** a Seller whose Shop has no connected Instagram account
**When** the Seller tries to turn Autopilot on
**Then** the system refuses and tells the Seller that the Instagram account must be connected first

### AC-05b (US-01) — cross-context

**Given** a Shop with Autopilot on
**When** its Instagram account gets disconnected
**Then** Autopilot stays on, the bot is allowed to speak in no conversation while the account is disconnected, settings warn the Seller that Instagram is disconnected and the bot is silent, and once the account is reconnected the bot is allowed to speak again without the Seller turning Autopilot back on

### AC-06 (US-01) — authorization

**Given** a Seller of one Shop
**When** that Seller tries to view or change the Autopilot settings of another Shop
**Then** the system denies it and reveals nothing about the other Shop's settings or linked files

### AC-07 (US-01) — authorization

**Given** Autopilot has not been released yet (it is released together with roadmap step 2), or the Shop is not admitted to early access after that release
**When** its Seller opens settings or the chat
**Then** no Autopilot section, AI label or pause icon is shown and Autopilot cannot be turned on for that Shop; demo mode likewise shows none of them until Autopilot is opened to all Sellers. Before the release, this slice is verified on staging only

### AC-08 (US-01) — happy path

**Given** a Seller whose Shop is missing the Stock Sheet, the Terms Doc, or both
**When** the Seller turns Autopilot on, or removes a file while Autopilot is on
**Then** the system allows it, and for as long as Autopilot is on and a file is missing the Autopilot card shows a warning for each missing file: without the Terms Doc, delivery and refund questions will be handed to a person; without the Stock Sheet, stock and price questions will be handed to a person

### AC-09 (US-02) — happy path

**Given** a Seller with a Terms Doc shared as «anyone with the link can view»
**When** the Seller pastes its link into the Terms Doc field and saves
**Then** the system reads the file, keeps the link, and shows the Link status as readable with the time of the check

### AC-10 (US-03) — happy path

**Given** a Seller with a Stock Sheet shared as «anyone with the link can view»
**When** the Seller pastes its link into the Stock Sheet field and saves
**Then** the system reads the file, keeps the link, and shows the Link status as readable with the time of the check

### AC-11 (US-02, US-03) — error

**Given** a Seller with a Terms Doc or Stock Sheet that is not shared as «anyone with the link can view»
**When** the Seller pastes its link and saves
**Then** the system does not keep the link, explains how to share the file so it can be read, and a failing link never blocks saving the Shop's other settings — including the Autopilot switch and the other file link in the same card, each of which is saved on its own; if the field already held a readable link, that link and its Link status stay as they were, otherwise the Link status stays «not linked»

### AC-11b (US-02, US-03, US-04) — error

**Given** a Seller who pastes a new Terms Doc or Stock Sheet link
**When** the check cannot finish — Google does not answer, the check runs out of time, or the Shop has already used its 10 link checks this minute (changing both links in one save counts as two checks)
**Then** the system does not keep the new link, keeps the previous link and Link status as they were, and tells the Seller the file could not be checked right now and to try again in a minute — without the sharing instructions of AC-11. Link status only ever shows «readable» with the check time, or «not linked»

### AC-12 (US-02, US-03) — error

**Given** a Seller filling in the file fields
**When** the Seller pastes a link that is not a native Google Doc or Google Sheet (a link to a specific tab still counts; a Drive link to an uploaded Excel or Word file, or a «published to the web» link, does not), or a Sheet into the Terms Doc field, or a Doc into the Stock Sheet field
**Then** the system does not keep the link and tells the Seller which kind of file that field expects

### AC-13 (US-04) — happy path

**Given** a Seller whose linked files were checked earlier
**When** the Seller saves other settings without changing either link
**Then** the files are not checked again and each Link status keeps its earlier result and time

### AC-14 (US-04) — happy path

**Given** a Seller with a linked Terms Doc or Stock Sheet
**When** the Seller removes that link and saves
**Then** its Link status shows «not linked» and Autopilot stays as it was

### AC-15 (US-05) — happy path

**Given** a conversation that contains messages recorded as bot-written (in this slice, seeded records)
**When** the Seller opens the conversation, or such a message arrives while the conversation is open — and, once Autopilot is open to all Sellers, in demo mode too
**Then** each bot-written message is shown on the Shop's side of the thread with the AI label, and messages the Seller wrote carry no AI label

### AC-16 (US-06) — happy path

**Given** a conversation paused with reason «seller» (in this slice, a seeded record)
**When** the Seller looks at the chat list or opens that conversation, whether Autopilot is on or off
**Then** the conversation shows the pause icon with the reason «seller» in both places

### AC-17 (US-06) — happy path

**Given** a conversation paused with reason «needs a person» (in this slice, a seeded record)
**When** the Seller looks at the chat list or opens that conversation, whether Autopilot is on or off
**Then** the conversation shows the pause icon with the reason «needs a person» in both places, and in the chat list it can be told apart from a «seller» pause at a glance; sorting and filtering by pause are not part of this slice

### AC-18 (US-01, US-02, US-03) — error

**Given** a Seller who changed the Autopilot card and another settings card
**When** one of the two fails its check
**Then** the Autopilot card is saved and checked independently of the other settings cards, and its failure never undoes or blocks another card, nor another card's failure the Autopilot card

## 6. Non-functional requirements

| Aspect | Target | Measurement |
|---|---|---|
| Latency p95 — saving a changed Stock Sheet or Terms Doc link, check included | ≤ 5 s | API request log for settings saves that change a link |
| Latency p95 — saving settings without a link change | ≤ 1 s | API request log for settings saves |
| Live update — AI label or pause icon appearing in an open dashboard | ≤ 2 s after the message or pause is recorded | e2e test on staging |
| Accuracy — Autopilot off takes effect | 0 of N conversations count as active for the bot once «off» is confirmed | automated test over a Shop with N conversations; from roadmap step 2, also an audit of bot-written messages against the time Autopilot was switched off |
| Availability — reading Autopilot settings and loading chat history in the dashboard | 99.5% per month, counted from the Autopilot release (with roadmap step 2) | external uptime monitor on those two surfaces, monthly SLO window |

## 6.1 Security / privacy

- **Data classification:** internal — Shop settings plus links to files the Seller has chosen to make readable by anyone with the link.
- **Personal data touched:** no new Customer data. New Seller-provided fields: the Stock Sheet link, the Terms Doc link (internal) and each file's Link status (internal). The file contents stay with the Seller; this slice only reads them to check the link.
- **AuthZ/AuthN impact:** only the Shop's own signed-in Seller can see or change the Autopilot switch, the links and their Link status. Turning Autopilot on also requires the Shop to be admitted to early access. The system reads only Google Docs and Google Sheets addresses, never anything else a Seller pastes.
- **Abuse cases:**
  - Cross-tenant access — a Seller tries to read another Shop's settings or links: denied, without revealing whether that Shop has Autopilot or any files.
  - Server-side fetch of an arbitrary address — a link to a non-Google or internal address: refused before the system makes any request, with the same explanation as a wrong kind of link.
  - Spam checks — repeated link changes to make the system read files over and over: at most 10 link checks per minute per Shop; above that the Seller is asked to wait.
  - Data leak through link sharing — a Seller keeps Customer personal data in a file shared with anyone who has the link: settings tell the Seller that anyone with the link can open the file and that it should hold only stock, prices and terms.
  - Early-access bypass — a Shop outside early access sends the change directly, without the settings page: denied.
- **Security review:** Required — the system starts reading Seller-supplied links from its own servers.

## 7. Metrics / KPIs

The 80% and 70% targets are starting estimates with no data behind them, and the early-access group is small, so read the percentages as direction rather than proof.

- **Setup completion** — share of early-access Shops with Autopilot on and at least one readable file — baseline: 0 (new), target: ≥ 80% within 14 days of a Shop getting access (access starts no earlier than the roadmap step 2 release).
- **Link readable on the first try** — share of link saves whose first check is readable — baseline: 0 (new), target: ≥ 70% over the first 30 days of early access; below that, the sharing instructions get reworked.
- **Night and weekend reply-time baseline** (brief §6 risk 4, roadmap D4) — median time from a Customer message to the Seller's first reply, nights and weekends — «nights» are 20:00–09:00 and «weekends» are all of Saturday and Sunday, Europe/Kyiv time, by default; the window can be changed later, and a change applies to the baseline and to later measurements alike so they stay comparable — baseline: TBD, measured from existing message timestamps over the 4 weeks before roadmap step 2 ships; target: the baseline is recorded before step 2 is released, so step 2's effect can be compared.

## 8. Open questions

- [ ] Which Shops get Autopilot early access, and who admits them? Default now: the owner admits Shops by hand. — owner: Oleksii B, due: before `/sdd:design autopilot-setup`
- [ ] Can anyone besides the Seller change Autopilot settings (roadmap D6)? Default now: only the Shop's Seller. — owner: Oleksii B, due: before `/sdd:specify` of roadmap step 3
- [ ] Does the bot tell Customers it is automated, and in which languages does it reply (roadmap D3)? Default now: undecided; nothing reaches Customers in this slice. — owner: Oleksii B, due: before `/sdd:specify` of roadmap step 2
- [ ] What are the success metrics for Autopilot as a whole beyond setup (roadmap D4)? Default now: only the §7 baseline is measured. — owner: Oleksii B, due: before `/sdd:specify` of roadmap step 2
- [ ] (review 2026-11-01, R2 / AC-12) Can an uploaded .docx/.xlsx that was opened in Google be told apart from a native Doc/Sheet through the public export, so AC-12's "wrong kind" copy holds? Default now: the parser judges by the URL path only. — owner: Oleksii B, due: before `/sdd:specify` of roadmap step 2
- [ ] (review 2026-11-01, test-plan.md:79 / AC-17) Add the visual-regression check that the two pause icons are told apart at a glance. Default now: AC-17 is asserted through visible reason text and distinct accessible names. — owner: Oleksii B, due: before `/sdd:specify` of roadmap step 2
- [ ] (review 2026-11-01 re-review, R2-S1 / §6 live update, AC-15..AC-17) Add a staging-only e2e check that seeds an AI message and a pause through `autopilot:admin seed` and asserts both appear in an open dashboard within 2 s. Default now: CI e2e proves the dashboard renders a pushed event against a contract-shaped fake; the end-to-end timing is not measured. — owner: Oleksii B, due: before `/sdd:specify` of roadmap step 2
