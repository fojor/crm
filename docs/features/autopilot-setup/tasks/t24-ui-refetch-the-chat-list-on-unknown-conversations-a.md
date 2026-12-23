---
id: T24
title: "Refetch the chat list on unknown conversations and read the history pauseReason"
layer: "ui"
deps: []
blocks: ["T28"]
acs: ["AC-15", "AC-16", "AC-17"]
files_hint:
  - "apps/dashboard/src/App.tsx"
  - "apps/dashboard/src/api/client.ts"
  - "apps/dashboard/src/api/__tests__/client-autopilot.test.ts"
  - "apps/dashboard/src/__tests__/"
owner: "Oleksii B"
estimate: "M"
source: "review-2026-11-01 S3, Q6"
status: "done"
step: "COMMIT"
---

# T24 — Refetch the chat list on unknown conversations and read the history pauseReason

Follow-up from the independent review: findings S3, Q6 in [review-2026-11-01.md](../_review/review-2026-11-01.md). That record holds the cited problem, the `file:line` evidence and the agreed fix. Read it first.

## Definition of Done

A NEW_MESSAGE or CONVERSATION_UPDATED event naming a conversation the dashboard does not have triggers one list refetch, so the conversation appears without a reload; opening a thread merges the history response's pauseReason into the conversation so the header is current (review S3, Q6).

## Acceptance criteria

AC-15, AC-16, AC-17. The full text is in [spec.md §5](../spec.md).
