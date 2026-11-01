---
id: T25
title: "Show the pause reason as visible text with an accessible name"
layer: "ui"
deps: []
blocks: ["T28"]
acs: ["AC-16", "AC-17"]
files_hint:
  - "apps/dashboard/src/components/chats/PauseBadge.tsx"
  - "apps/dashboard/src/components/chats/ChatsList.tsx"
  - "apps/dashboard/src/components/chats/ActiveChat.tsx"
  - "apps/dashboard/src/components/chats/__tests__/"
owner: "Oleksii B"
estimate: "S"
source: "review-2026-11-01 S2, Q5, Q8"
status: "done"
step: "COMMIT"
---

# T25 — Show the pause reason as visible text with an accessible name

Follow-up from the independent review: findings S2, Q5, Q8 in [review-2026-11-01.md](../_review/review-2026-11-01.md). That record holds the cited problem, the `file:line` evidence and the agreed fix. Read it first.

## Definition of Done

The thread header shows «Пауза: продавець» or «Потрібна людина» as visible text and the list row shows a short visible reason; the badge exposes role=img with the reason as its name; tests assert visible text and getByRole names, not class names (review S2, Q5, Q8).

## Acceptance criteria

AC-16, AC-17. The full text is in [spec.md §5](../spec.md).
