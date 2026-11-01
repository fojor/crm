# Tracker — autopilot-setup

> Status of every task in the epic. `implement` updates **Status** and **Step** after every
> subagent it runs (and commits them with the task), so this table shows where the run is right now.
> Status: `todo` · `in_progress` · `blocked` · `review` · `done`.
> Step: `SELECT` · `RED` · `GREEN` · `REFACTOR` · `GATE` · `REVIEW` · `COMMIT` (`—` before the task starts).
> A `blocked` row carries its reason in Step, e.g. `GATE — lint red after 3 retries`.

| # | Task | Layer | Owner | Estimate | Blocked by | Status | Step |
|---|---|---|---|---|---|---|---|
| T1 | [Promote expand migrations 01–03: Autopilot columns, pause reason, chat-read indexes](./t01-expand-migration-autopilot-columns.md) | migration | Oleksii B | S | — | done | COMMIT |
| T2 | [Implement Autopilot availability, canBotSpeak and the sender/pause mappings](./t02-domain-availability-can-bot-speak.md) | domain | Oleksii B | M | T1 | done | COMMIT |
| T3 | [Parse a pasted link into a Google file id and kind, refusing everything else](./t03-domain-google-link-parser.md) | domain | Oleksii B | S | — | done | COMMIT |
| T4 | [Check a parsed file through Google's public export with a per-Shop rate limit](./t04-infra-google-export-check-rate-limit.md) | infra | Oleksii B | M | T3 | done | COMMIT |
| T5 | [Add GET /api/seller/autopilot and PUT /api/seller/autopilot/enabled](./t05-ports-autopilot-card-and-switch.md) | ports | Oleksii B | M | T1, T2 | done | COMMIT |
| T6 | [Add PUT and DELETE /api/seller/autopilot/files/{file} with the link-check log line](./t06-ports-linked-file-save-remove.md) | ports | Oleksii B | M | T4, T5 | done | COMMIT |
| T7 | [Stop the meta-worker writing is_autopilot_enabled; new conversations start not paused](./t07-app-meta-worker-never-paused.md) | app | Oleksii B | S | T1 | done | COMMIT |
| T8 | [Expose the ai sender and pauseReason in the chat list and history endpoints](./t08-ports-chat-endpoints-ai-sender-pause.md) | ports | Oleksii B | M | T1, T2 | done | COMMIT |
| T9 | [Carry sender ai and pauseReason in NEW_MESSAGE and CONVERSATION_UPDATED events](./t09-infra-events-sender-pause-reason.md) | infra | Oleksii B | S | T2 | done | COMMIT |
| T10 | [Add the public GET /api/health/autopilot availability probe](./t10-ports-health-autopilot-probe.md) | ports | Oleksii B | S | — | done | COMMIT |
| T11 | [Add the owner's autopilot-admin script: admit, revoke and staging-only seed](./t11-app-autopilot-admin-script.md) | app | Oleksii B | M | T1, T9 | done | COMMIT |
| T12 | [Add the Autopilot card calls, types and demo branches to the dashboard client](./t12-ui-client-autopilot-calls-demo.md) | ui | Oleksii B | S | — | done | COMMIT |
| T13 | [Build the Autopilot card on SCR-01: switch, availability and warnings](./t13-ui-autopilot-card-switch-warnings.md) | ui | Oleksii B | M | T12 | done | COMMIT |
| T14 | [Add the Terms Doc and Stock Sheet fields with Link status to the Autopilot card](./t14-ui-card-file-links-link-status.md) | ui | Oleksii B | M | T13 | done | COMMIT |
| T15 | [Show the AI label on bot-written messages in the conversation thread (SCR-03)](./t15-ui-ai-label-thread.md) | ui | Oleksii B | S | T12 | done | COMMIT |
| T16 | [Show the pause icon with its reason in the chat list (SCR-02) and thread header (SCR-03)](./t16-ui-pause-icon-list-and-thread.md) | ui | Oleksii B | M | T15 | done | COMMIT |
| T17 | [Prove the bot-may-speak accuracy over N conversations (integration)](./t17-tests-bot-may-speak-accuracy.md) | tests | Oleksii B | S | T1, T2, T5 | done | COMMIT |
| T18 | [Promote contract migration 04: drop conversations.is_autopilot_enabled (release B)](./t18-contract-migration-drop-is-autopilot-enabled.md) | migration | Oleksii B | S | T7, T8, T16 | blocked | release B — promote only after release A (T1–T17) is deployed |
| T19 | [Treat a 307 to googleusercontent.com as readable and accept /u/<n>/ links](./t19-infra-treat-a-307-to-googleusercontent-com-as-readable.md) | infra | Oleksii B | S | — | done | COMMIT |
| T20 | [Move the DB-backed suites out of pnpm test into test/integration with a DB-reachable skip](./t20-tests-move-the-db-backed-suites-out-of-pnpm-test-into.md) | tests | Oleksii B | S | — | done | COMMIT |
| T21 | [Log the [GoogleFiles] line through console.info and cap the link length](./t21-ports-log-the-googlefiles-line-through-console-info-an.md) | ports | Oleksii B | S | T20 | done | COMMIT |
| T22 | [Cover rate limit, deauthorize and early-access refusals on the real path](./t22-tests-cover-rate-limit-deauthorize-and-early-access-re.md) | tests | Oleksii B | M | T20, T21 | done | COMMIT |
| T23 | [Seed an existing conversation, never hang on Redis, and type-check the admin script](./t23-app-seed-an-existing-conversation-never-hang-on-redi.md) | app | Oleksii B | M | T20 | done | COMMIT |
| T24 | [Refetch the chat list on unknown conversations and read the history pauseReason](./t24-ui-refetch-the-chat-list-on-unknown-conversations-a.md) | ui | Oleksii B | M | — | done | COMMIT |
| T25 | [Show the pause reason as visible text with an accessible name](./t25-ui-show-the-pause-reason-as-visible-text-with-an-ac.md) | ui | Oleksii B | S | — | done | COMMIT |
| T26 | [Keep the typed link on failure, show load errors, and announce card feedback](./t26-ui-keep-the-typed-link-on-failure-show-load-errors.md) | ui | Oleksii B | M | — | done | COMMIT |
| T27 | [Prove AC-18 independence in both failing directions](./t27-tests-prove-ac-18-independence-in-both-failing-directi.md) | tests | Oleksii B | S | T26 | done | COMMIT |
| T28 | [Add the e2e-through-UI and contract tests from the test plan](./t28-tests-add-the-e2e-through-ui-and-contract-tests-from-t.md) | tests | Oleksii B | M | T19, T21, T23, T24, T25, T26 | done | COMMIT |
| T29 | [Correct the test plan's e2e backend, live-timing and redirect rows](./t29-docs-correct-the-test-plan-e2e-live-timing-and-redirect.md) | docs | Oleksii B | S | — | done | COMMIT |
| T30 | [Document the 2048-character link limit and make the contract validator strict](./t30-contract-document-the-2048-link-limit-and-strict-validator.md) | contract | Oleksii B | S | — | todo | SELECT |
| T31 | [Prove a switch save never re-checks a link (AC-13 integration)](./t31-tests-prove-a-switch-save-never-re-checks-a-link.md) | tests | Oleksii B | S | — | todo | SELECT |
| T32 | [Guard and dedupe the unknown-conversation refetch](./t32-ui-guard-and-dedupe-the-unknown-conversation-refetch.md) | ui | Oleksii B | S | — | todo | SELECT |
| T33 | [Show the load text when the Autopilot card fails to load](./t33-ui-show-the-load-text-when-the-autopilot-card-fails.md) | ui | Oleksii B | S | — | todo | SELECT |
| T34 | [Stop re-fetching the open thread's history on every poll](./t34-ui-stop-re-fetching-the-open-thread-history-on-poll.md) | ui | Oleksii B | S | T32 | todo | SELECT |

**Total:** 34 tasks (T19–T28 are follow-ups from review-2026-11-01, T29–T34 from review-2026-11-01-2), ~16.5 person-days (S ≈ ½ day, M ≈ 1 day). T18 ships separately as release B.
