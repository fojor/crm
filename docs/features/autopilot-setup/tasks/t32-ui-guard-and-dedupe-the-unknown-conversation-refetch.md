---
id: T32
title: "Guard and dedupe the unknown-conversation refetch"
layer: "ui"
deps: []
blocks: ["T34"]
acs: ["AC-15", "AC-16"]
files_hint:
  - "apps/dashboard/src/App.tsx"
  - "apps/dashboard/src/__tests__/App-conversations.test.tsx"
owner: "Oleksii B"
estimate: "S"
source: "review-2026-11-01-2 R2-Q1"
status: "todo"
step: "SELECT"
---

# T32 — Guard and dedupe the unknown-conversation refetch

Follow-up from the independent re-review: findings R2-Q1 in [review-2026-11-01-2.md](../_review/review-2026-11-01-2.md). That record holds the cited problem, the `file:line` evidence and the agreed fix. Read it first.

## Definition of Done

A refetch that returns an empty list never replaces the chat list, and concurrent events for unknown conversations share one in-flight list request; tests cover a [] refetch and the NEW_MESSAGE + CONVERSATION_UPDATED pair for one unknown id (one call) (review R2-Q1).

## Acceptance criteria

AC-15, AC-16. The full text is in [spec.md §5](../spec.md).
