# Spec: Display format for Ukrainian phone numbers

Spec ID: format-ukrainian-phone
Status: approved — ready for planning; no open question blocks it (the user has not reviewed the text)
Approved: 2026-12-23 — "marks the spec ready for planning if no question blocks it" (instruction given before the spec was written)
Supersedes: —
Date: 2026-12-23 · Packages: validation (`packages/validation`) · Author: spec-creator (user not available for questions in this run)

## Problem and user
Sellers read Customers' phone numbers in the dashboard, and Customers see their own number in the checkout. Both apps show the number as they receive it, for example `+380501234567` (`apps/dashboard/src/components/orders/OrdersView.tsx:130`, `apps/checkout/src/components/ReceiptModal.tsx:287`). Thirteen characters without a break are hard to read, compare or dictate. The dashboard's demo orders already use the grouped form `+380 97 123 45 67` (`apps/dashboard/src/api/client.ts:219`), so real and demo orders look different. The direct user of this feature is the developer of the dashboard and checkout, who has no shared way to turn a normalized number into the grouped form.

## Goals / Non-goals
**Goals**
1. Every normalized Ukrainian number has exactly one display form, `+380 97 123 45 67`, available from the shared validation package.
2. Any other text passes through with 0 characters changed, so a display surface can hand over whatever it has.

**Non-goals**
- UI changes. The dashboard and checkout start using the formatter in a later feature (request).
- Normalizing, validating or correcting numbers. The existing phone validation keeps that job (request).
- Formatting numbers of other countries (request: such input is returned unchanged).
- Checking that the operator code belongs to a mobile network. The existing phone validation does not check it either (`packages/validation/src/index.ts:11`).
- Formatting a number while the Customer types it in the checkout. That field has its own behaviour today (`apps/checkout/src/components/RecipientForm.tsx:17`).

## User stories
- **US1** — As a dashboard or checkout developer, I want to turn a normalized Ukrainian number into its display form, so that Sellers and Customers can read it at a glance. → AC1, AC6
- **US2** — As a dashboard or checkout developer, I want any other text back unchanged, so that placeholders and unusual numbers are still shown as they are. → AC2, AC3, AC4, AC5, AC6

## Workflow
Not needed — a one-step feature with one participant: text goes in, and either its display form (AC1) or the same text (AC2–AC5) comes out.

## Acceptance criteria (EARS)
Terms used below:
- **Phone formatter** — the capability this spec adds to the validation package.
- **Normalized Ukrainian number** — text that consists of `+380` followed by exactly 9 digits (0–9) and nothing else. This is the form the existing phone validation produces.
- **Unchanged** — the output is identical to the input, character for character.

| ID | Pattern | Requirement | Story | Source |
|----|---------|-------------|-------|--------|
| AC1 | event-driven | WHEN the input is a normalized Ukrainian number, the phone formatter shall return `+380` and the 9 remaining digits in their original order, in groups of 2, 3, 2 and 2, with one ordinary space (U+0020) before each group. Example: `+380971234567` → `+380 97 123 45 67`. | US1 | request |
| AC2 | unwanted | IF the input is a Ukrainian number in any other notation (examples: `0971234567`, `380971234567`, `+38 (097) 123 45 67`), THEN the phone formatter shall return it unchanged. | US2 | request; `packages/validation/src/index.ts:4` |
| AC3 | event-driven | WHEN the input is already in the display form (example: `+380 97 123 45 67`), the phone formatter shall return it unchanged. | US2 | request; `apps/dashboard/src/api/client.ts:219` |
| AC4 | unwanted | IF the input starts with `+380` but has fewer or more than 9 digits after it, or has any extra character before, between or after the digits (examples: `+38097123456`, `+3809712345678`, ` +380971234567`, `+38097123456a`), THEN the phone formatter shall return it unchanged. | US2 | request |
| AC5 | unwanted | IF the input is any other text (examples: `+14155552671`, `Очікує заповнення`, empty text), THEN the phone formatter shall return it unchanged. | US2 | request; `apps/api/src/routes/orders.ts:30` |
| AC6 | ubiquitous | The validation package's unit tests shall include at least one passing check for each of AC1, AC2, AC3, AC4 and AC5. | US1, US2 | request |

## Edge cases
| ID | Case | Expected behaviour | Covered by |
|----|------|--------------------|------------|
| E1 | The order has no phone yet, and the dashboard receives the placeholder `Очікує заповнення` | The placeholder comes back unchanged | AC5 |
| E2 | The Customer has typed only part of the number, so the checkout holds `+380` plus fewer than 9 digits (`apps/checkout/src/App.tsx:493`) | Unchanged, no partial grouping | AC4 |
| E3 | The formatter receives its own output | Unchanged, no doubled spaces | AC3 |
| E4 | The number has a landline code, for example `+380441234567`; the existing phone validation accepts it | Formatted like any normalized number: `+380 44 123 45 67` | AC1 |
| E5 | A normalized number with a space or line break before or after it | Unchanged, not trimmed | AC4 |
| E6 | Empty text | Empty text | AC5 |
| E7 | There is no value at all (the checkout order can have no phone: `apps/checkout/src/types.ts:14`) | Outside the formatter: the display surface decides what to show | OQ1 |

## Non-functional requirements
| ID | Category | Requirement (EARS, with a number) | Source |
|----|----------|-----------------------------------|--------|
| NFR1 | compatibility | The validation package shall pass 100% of the unit tests that existed before this feature, with 0 of them edited. | request ("only adds the function and its unit tests") |

## Inputs and provenance
**Data inputs**
| Input | Comes from | Trusted? | Used for |
|-------|------------|----------|----------|
| Phone text of an order | typed by the Customer in the checkout, then normalized by the existing phone validation | no (→ UT1) | AC1–AC5 |
| Placeholder text shown instead of a missing phone | the product itself | yes | AC5 |

**Requirement sources**
| Source | Kind | Items |
|--------|------|-------|
| request, 2026-12-23 | user request | US1, US2, AC1–AC6, NFR1, non-goals |
| `packages/validation/src/index.ts:4` | current behaviour: what counts as a normalized number | AC1, AC2, E4 |
| `apps/dashboard/src/api/client.ts:219` | current behaviour: demo orders already in the display form | AC3, E3 |
| `apps/api/src/routes/orders.ts:30` | current behaviour: placeholder instead of a phone | AC5, E1 |
| `apps/checkout/src/App.tsx:493`, `apps/checkout/src/types.ts:14` | current behaviour: partial or missing phone | E2, E7 |

No design files were given, and none are needed. The spec is based on the request text and the current code.

## Untrusted inputs
| ID | Input | Threat | Requirement |
|----|-------|--------|-------------|
| UT1 | Phone text that did not pass the existing phone validation | HTML or script markup reaches a page, and a caller assumes the formatter made it safe | IF the input contains HTML or script markup, THEN the phone formatter shall return it unchanged, as plain text (→ AC5). The formatter is not a sanitiser; showing the result as plain text stays the job of each display surface. |

## Open questions
| ID | Question | Options (recommended first) | Blocking? | For |
|----|----------|-----------------------------|-----------|-----|
| OQ1 | Does the formatter accept a missing value (no phone at all), or only text? | a (recommended: the request speaks of returning input unchanged, the dashboard always has text, and the checkout already handles a missing phone itself) only text; the display surface handles a missing value / b accept a missing value and return it unchanged | no — AC1–AC6 hold for either answer | user · implementation-planner |
| OQ2 | Are the separators ordinary spaces or non-breaking spaces, which keep the number on one line? | a (recommended: it matches the user's example and the demo orders, and copied or searched text behaves predictably) ordinary spaces; a later UI feature can prevent wrapping itself / b non-breaking spaces | no — AC1 is written for option a | user |
| OQ3 | What is the public name of the formatter? | a (recommended: it matches the feature slug and the existing English names in the package) `formatUkrainianPhone` / b another name | no — no AC depends on it | implementation-planner |
