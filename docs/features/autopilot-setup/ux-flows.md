---
status: draft            # draft | approved
feature_size: "M"
updated_at: "2026-10-31"
---

# UX flows — autopilot-setup

> User flows for every UI-touching §4 user story of [`spec.md`](./spec.md), produced by `ux-flows` (after `clarify`, before
> `design`) and read by `design` (evidence for the target-surface + UI-architecture decisions),
> `sequences` (UI-driven flows align on SCR ids), `screens` (details every inventory row) and
> `plan-tests` (the e2e-through-UI paths). **Always markdown + mermaid `flowchart`**, whatever the
> design tool — this artifact is flow-altitude, not visual design.

## Platform decisions

- **Posture:** responsive-both — inferred from the code, because `docs/design-system.md` does not exist yet: the dashboard has a desktop sidebar with the chat list and the open conversation side by side, and a mobile bottom navigation where the list and the conversation open one at a time (`apps/dashboard/src/components/Sidebar.tsx`, `BottomNav.tsx`, `App.tsx:710-733`).
- **No new screens.** Autopilot setup is a new card inside the existing Settings tab; the AI label and the pause icon are markers inside the existing chat list and conversation thread.
- **Settings card saves on its own.** The Autopilot card is saved and checked independently of the other settings cards, and inside the card the switch and each file link are saved field by field (spec AC-11, AC-18). No dialog or wizard — a single card.
- **Hidden until release.** Before Autopilot is released with roadmap step 2, and for Shops outside early access after it, none of these elements appear (spec AC-07); the flows below assume a released, admitted Shop.
- **Design input (not decided here):** the AI label and the pause icon must appear in an already open dashboard within 2 s (spec §6) — how live updates reach the dashboard is for `design`.

## Screen inventory

| ID | Screen | Purpose | Entry | Exit |
|---|---|---|---|---|
| SCR-01 | Settings · Autopilot card | Turn Autopilot on and off, link the Stock Sheet and the Terms Doc, see each Link status and the warnings | Settings tab in the sidebar (desktop) or bottom navigation (mobile) | Any other tab |
| SCR-02 | Chat list | See every conversation, including which ones are paused and why | Chats tab | SCR-03 by selecting a conversation |
| SCR-03 | Conversation thread | Read a conversation, with bot-written messages labelled and the pause state shown | Selecting a conversation in SCR-02 | Back to SCR-02 (mobile) or selecting another conversation (desktop) |

## Flows

### Flow: US-01 — Turn Autopilot on and off

```mermaid
flowchart TD
    A["SCR-01 Settings · Autopilot card"] -->|"Seller turns Autopilot on"| B{"Instagram account connected?"}
    B -->|"no"| C["SCR-01 refused: connect Instagram first (AC-05)"]
    B -->|"yes"| D["SCR-01 Autopilot on (AC-01)"]
    D --> E{"Stock Sheet or Terms Doc missing?"}
    E -->|"yes"| F["SCR-01 warning per missing file (AC-08)"]
    E -->|"no"| G["SCR-01 on, no file warning"]
    D -->|"Instagram later disconnected"| H["SCR-01 warning: Instagram disconnected, bot silent (AC-05b)"]
    H -->|"Instagram reconnected"| D
    D -->|"Seller turns Autopilot off"| I["SCR-01 Autopilot off, pauses kept (AC-02, AC-04)"]
    I -->|"Seller turns it on again"| D
    X["SCR-01 without Autopilot card: not released or not in early access (AC-07)"]
```

The Seller opens Settings and turns Autopilot on. If the Shop's Instagram account is not connected, the card refuses and says to connect Instagram first. Otherwise Autopilot is on; if the Stock Sheet, the Terms Doc or both are missing, the card keeps showing a warning for each missing file, otherwise no warning. If Instagram gets disconnected later, Autopilot stays on but the card warns that Instagram is disconnected and the bot is silent; reconnecting brings the bot back without touching the switch. Turning Autopilot off records it as off and keeps every conversation's pause; turning it on again returns to the on state. Before the release, or for a Shop outside early access, the Settings page has no Autopilot card at all.

### Flow: US-02 — Link the Terms Doc

```mermaid
flowchart TD
    A["SCR-01 Settings · Autopilot card"] -->|"Seller pastes a Terms Doc link and saves"| B{"Native Google Doc link?"}
    B -->|"no: a Sheet, a Drive file, a published link or another address"| C["SCR-01 field error: this field expects a Google Doc (AC-12)"]
    B -->|"yes"| D{"Check finished?"}
    D -->|"no: Google not answering, timeout or check limit"| E["SCR-01 try again in a minute, previous link kept (AC-11b)"]
    D -->|"yes"| F{"Shared with anyone with the link?"}
    F -->|"no"| G["SCR-01 how to share the file, previous link kept (AC-11)"]
    F -->|"yes"| H["SCR-01 Link status: readable with check time (AC-09)"]
    C --> R["SCR-01 switch, other link and other cards still saved (AC-11, AC-18)"]
    E --> R
    G --> R
```

The Seller pastes a Terms Doc link into the card and saves. If it is not a native Google Doc — a Sheet, an uploaded Drive file, a «published to the web» link or any other address — the field says it expects a Google Doc. If the check cannot finish because Google does not answer, it times out or the Shop hit its check limit, the card asks to try again in a minute and keeps the previous link. If the file is not shared with anyone who has the link, the card explains how to share it and keeps the previous link. Otherwise the link is kept and its Link status shows readable with the check time. In every failing branch, the Autopilot switch, the other file link and the other settings cards are still saved.

### Flow: US-03 — Link the Stock Sheet

```mermaid
flowchart TD
    A["SCR-01 Settings · Autopilot card"] -->|"Seller pastes a Stock Sheet link and saves"| B{"Native Google Sheet link?"}
    B -->|"no: a Doc, a Drive file, a published link or another address"| C["SCR-01 field error: this field expects a Google Sheet (AC-12)"]
    B -->|"yes, including a link to one tab"| D{"Check finished?"}
    D -->|"no: Google not answering, timeout or check limit"| E["SCR-01 try again in a minute, previous link kept (AC-11b)"]
    D -->|"yes"| F{"Shared with anyone with the link?"}
    F -->|"no"| G["SCR-01 how to share the file, previous link kept (AC-11)"]
    F -->|"yes"| H["SCR-01 Link status: readable with check time (AC-10)"]
    C --> R["SCR-01 switch, other link and other cards still saved (AC-11, AC-18)"]
    E --> R
    G --> R
```

The same path as the Terms Doc, for the Stock Sheet field: a Doc, an uploaded Drive file, a published link or another address gets a field error saying it expects a Google Sheet (a link to one tab of a Sheet is fine); a check that cannot finish asks to try again and keeps the previous link; a Sheet not shared with anyone who has the link gets the sharing instructions and keeps the previous link; a readable Sheet is kept with its Link status and check time. Every failing branch still saves the rest of the card and the other cards.

### Flow: US-04 — See each file's Link status

```mermaid
flowchart TD
    A["SCR-01 Settings · Autopilot card"] --> B{"File field linked?"}
    B -->|"yes"| C["Link status: readable with last check time"]
    B -->|"no"| D["Link status: not linked"]
    A -->|"Seller saves other settings, links unchanged"| E["SCR-01 statuses and times unchanged, no new check (AC-13)"]
    A -->|"Seller removes a link and saves"| F["SCR-01 Link status not linked, Autopilot unchanged (AC-14)"]
    F -->|"Autopilot is on"| G["SCR-01 warning for the now missing file (AC-08)"]
```

On the Autopilot card each file shows one of two Link statuses: readable with the time of its last check, or not linked. Saving other settings without touching the links does not check the files again, so both statuses and times stay as they were. Removing a link shows it as not linked and leaves Autopilot as it was; if Autopilot is on, the card adds the warning for the file that is now missing.

### Flow: US-05 — Recognise bot-written messages

```mermaid
flowchart TD
    A["SCR-02 Chat list"] -->|"desktop: select a conversation, list stays visible"| C["SCR-03 Conversation thread"]
    A -->|"mobile: tap a conversation, list hides"| C
    C --> D["Bot-written messages on the Shop side with the AI label, Seller messages without it (AC-15)"]
    C -->|"a bot-written message arrives while open"| D
    C -->|"mobile: back"| A
```

The Seller opens a conversation from the chat list — on desktop the list stays beside the thread, on mobile the thread replaces the list and back returns to it. In the thread, every bot-written message sits on the Shop's side with the AI label and every message the Seller wrote has none. A bot-written message that arrives while the thread is open shows the label too. In this slice the bot-written messages are seeded records.

### Flow: US-06 — See where the bot is paused

```mermaid
flowchart TD
    A["SCR-02 Chat list"] --> B{"Conversation paused?"}
    B -->|"no"| C["No pause icon"]
    B -->|"reason seller"| D["Pause icon: seller (AC-16)"]
    B -->|"reason needs a person"| E["Pause icon: needs a person, told apart at a glance (AC-17)"]
    D -->|"open conversation"| F["SCR-03 thread shows pause icon: seller (AC-16)"]
    E -->|"open conversation"| G["SCR-03 thread shows pause icon: needs a person (AC-17)"]
    H["Same icons while Autopilot is off (AC-04, AC-16, AC-17)"]
```

In the chat list a conversation that is not paused has no pause icon. A conversation paused by the Seller shows the pause icon with the reason «seller»; one paused because it needs a person shows the icon with «needs a person», which can be told apart from a «seller» pause at a glance. Opening either conversation shows the same pause icon and reason in the thread. The icons stay exactly the same while Autopilot is off. In this slice the paused conversations are seeded records.

### Out of scope here

All six §4 user stories touch the UI, so none is left out. The Customer role has no story in this slice (spec §4).

## AC coverage

| AC | Shown by | Notes |
|---|---|---|
| AC-01 | Flow US-01 → node D | |
| AC-02 | Flow US-01 → node I | |
| AC-03 | N/A | The bot's permission to speak in a new or never-paused conversation has no screen in this slice; verified in data (spec §6 Accuracy row) |
| AC-04 | Flow US-01 → node I; Flow US-06 → node H | Pauses kept across off/on and visible while off |
| AC-05 | Flow US-01 → branch B «no» → node C | |
| AC-05b | Flow US-01 → nodes H ↔ D | |
| AC-06 | N/A | Another Shop's settings are never reachable from the dashboard; the denial happens outside any screen |
| AC-07 | Flow US-01 → node X; Platform decisions «Hidden until release» | Also hides the AI label and pause icon |
| AC-08 | Flow US-01 → node F; Flow US-04 → node G | |
| AC-09 | Flow US-02 → node H | |
| AC-10 | Flow US-03 → node H | |
| AC-11 | Flows US-02, US-03 → node G and node R | |
| AC-11b | Flows US-02, US-03 → node E | |
| AC-12 | Flows US-02, US-03 → node C | |
| AC-13 | Flow US-04 → node E | |
| AC-14 | Flow US-04 → node F | |
| AC-15 | Flow US-05 → node D | Seeded records in this slice |
| AC-16 | Flow US-06 → nodes D, F, H | Seeded records in this slice |
| AC-17 | Flow US-06 → nodes E, G, H | Seeded records in this slice |
| AC-18 | Flows US-02, US-03 → node R | |
