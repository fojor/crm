# Display format for Ukrainian phone numbers — implementation plan

Status: implemented (2026-12-23) · Execution: single-agent · Spec: docs/features/format-ukrainian-phone/spec.md (Spec ID format-ukrainian-phone, approved, not committed yet) · Size: S (one function and its tests in one package) · Packages: `packages/validation` · Branch: feat/format-ukrainian-phone · Base commit: c4a800f · Date: 2026-12-23

Approval: "Use single-agent mode. Record any open question with its recommended answer in the plan; if nothing blocks it, set the plan Status to ready (quote this instruction as the approval)." — user instruction, 2026-12-23, given before the plan was written. The user has not reviewed the plan text.

## 1. Plannability check
| ID | Requirement (short quote) | Verdict | Evidence / note |
|----|---------------------------|---------|-----------------|
| AC1 | "return `+380` and the 9 remaining digits … in groups of 2, 3, 2 and 2" | plannable | |
| AC2 | "a Ukrainian number in any other notation … unchanged" | plannable | |
| AC3 | "already in the display form … unchanged" | plannable | |
| AC4 | "fewer or more than 9 digits … or any extra character … unchanged" | plannable | |
| AC5 | "any other text … unchanged" | plannable | |
| AC6 | "at least one passing check for each of AC1 … AC5" | plannable | |
| NFR1 | "pass 100% of the unit tests that existed before …, with 0 of them edited" | plannable | the new tests go into a new file (§3) |
| UT1 | "HTML or script markup … unchanged, as plain text" | plannable | same path as AC5 |

No spec changes are needed.

## 2. Recommendations
None. The feature is already the smallest useful slice.

## 3. Decisions (how)
| Topic | Decision |
|-------|----------|
| Public name (OQ3) | `formatUkrainianPhone`, the spec's recommended option. The name is not used anywhere in `apps` or `packages`. |
| Missing value (OQ1) | The parameter is `string` only, the spec's recommended option. A display surface with an optional phone handles the missing value itself. |
| Separator (OQ2) | Ordinary space U+0020, as AC1 is written. |
| Function location | `packages/validation/src/index.ts`, the package's only source file and its entry point (`package.json` `main`). A separate module for one short function would add a re-export and nothing else. |
| Position in the file | At the end, after `CreateFeedbackInput`. `docs/architecture-map.md:78,88` cites `index.ts:28`; inserting the function higher up would make that citation wrong. |
| Test location | A new file, `packages/validation/src/__tests__/format-ukrainian-phone.test.ts`. The existing test file stays untouched, which makes NFR1 easy to prove. |
| Failure cases | The function stores nothing and never throws. For AC2, AC4 and AC5 the result is the input itself, on the first call and every later one. |

## 4. Design
One pure function: a single anchored regular expression with four capture groups, applied with `String.prototype.replace`.

```ts
export function formatUkrainianPhone(phone: string): string
// pattern:     /^\+380(\d{2})(\d{3})(\d{2})(\d{2})$/
// replacement: '+380 $1 $2 $3 $4'
```

- `replace` returns the original text when the pattern does not match, so AC2–AC5 need no branch of their own.
- Without the `m` flag, JavaScript's `$` matches only the very end of the text, so a trailing line break does not match (E5). `\d` matches only 0–9.

Rejected alternative: running the input through `ukrainianPhoneSchema` first. It trims and normalizes, so `0971234567` would come back changed, against AC2 and AC4.

### API and contracts
| Interface | Kind | Shape (fields, errors) | Producer → consumer | Covers |
|-----------|------|------------------------|---------------------|--------|
| `formatUkrainianPhone` | exported function of `@crm/validation` | `(phone: string) => string`; never throws | validation → dashboard, checkout (in a later feature) | AC1–AC5, UT1 |

### Impact map
| Package | Layer / folder | File | New / Changed | Skills (implementer set) | Step | ACs | Stream |
|---------|----------------|------|---------------|--------------------------|------|-----|--------|
| `packages/validation` | `src` (flat package, no layers) | `packages/validation/src/index.ts` | Changed | none applies | S1 | AC1–AC5 | W1 |
| `packages/validation` | `src/__tests__` | `packages/validation/src/__tests__/format-ukrainian-phone.test.ts` | New | none applies | S1 | AC1–AC6 | W1 |

### Constraints
- **C1** Minimum code: no options, no extra abstractions, no handling of impossible cases — source: `AGENTS.md` §2.
- **C2** Surgical change: existing code, comments and formatting stay as they are; match the file's style (single quotes, semicolons, a short Ukrainian comment above each block) — source: `AGENTS.md` §3, `packages/validation/src/index.ts`.
- **C3** `packages/validation/src/__tests__/validation.test.ts` is not edited — source: spec NFR1.
- **C4** No changes in `apps/*` and no new dependency — source: spec Non-goals and NFR1.

## 5. Implementation plan

### S1. Add `formatUkrainianPhone` and its unit tests — package: `packages/validation` · depends on: — · stream: W1
- **Covers:** AC1, AC2, AC3, AC4, AC5, AC6 (+ E1–E6, NFR1, UT1)
- **Files:** `packages/validation/src/index.ts` (changed), `packages/validation/src/__tests__/format-ukrainian-phone.test.ts` (new)
- **Change:**
  1. Write the test file first, importing `formatUkrainianPhone` from `'../index'` and `describe`, `it`, `expect` from `'vitest'`. The new tests fail because the function does not exist yet.
  2. Append the function from §4 to the end of `index.ts`, with a one-line Ukrainian comment above it. The tests pass.
- **Skills to apply:** none. The step touches no Zod schema, no type-level code, no React and no layered backend code.
- **Rules that must hold:** C1, C2, C3, C4
- **Tests:** `format-ukrainian-phone.test.ts`, one `it` per row, with the AC ID in its name:

| Case | Inputs | Expected |
|------|--------|----------|
| AC1 (E4) | `+380971234567`; `+380441234567` | `+380 97 123 45 67`; `+380 44 123 45 67` |
| AC2 | `0971234567`; `380971234567`; `+38 (097) 123 45 67` | unchanged |
| AC3 (E3) | `+380 97 123 45 67`; the function's own output for `+380971234567` | unchanged |
| AC4 (E2, E5) | `+38097123456`; `+3809712345678`; ` +380971234567`; `+380971234567 `; `+380971234567\n`; `+38097123456a`; `+38097-1234567` | unchanged |
| AC5 (E1, E6) | `+14155552671`; `Очікує заповнення`; empty text | unchanged |
| AC5, UT1 | `<script>alert(1)</script>`; `<b>+380971234567</b>` | unchanged |

- **Done when:**
  - `pnpm --filter @crm/validation test` passes, with both test files in the run.
  - `pnpm --filter @crm/validation check-types` passes.
  - `git diff c4a800f -- packages/validation/src/__tests__/validation.test.ts` prints nothing (NFR1).

### Verification
| Package | Commands (in this order) |
|---------|--------------------------|
| `packages/validation` | `pnpm --filter @crm/validation test` · `pnpm --filter @crm/validation check-types` |

The package has no lint script. No browser check is needed, because no UI changes.

### AC coverage
All tests are in `packages/validation/src/__tests__/format-ukrainian-phone.test.ts` unless another file is named.

| AC | Steps | Test that proves it (file › case) |
|----|-------|-----------------------------------|
| AC1 | S1 | case AC1 |
| AC2 | S1 | case AC2 |
| AC3 | S1 | case AC3 |
| AC4 | S1 | case AC4 |
| AC5 | S1 | cases AC5 and "AC5, UT1" |
| AC6 | S1 | the whole file passes, with a case for each of AC1–AC5 |

NFR1 is proved by `validation.test.ts` passing with an empty diff, and UT1 by the case "AC5, UT1".

## 6. Execution mode
single-agent: implementer runs S1. The user chose this mode in the instruction quoted under Status. It also fits the work: one step in one package.

## 7. Risks & open points
None of the questions blocks the plan. Each follows the spec's recommended option.
- **Q1** (OQ1) Should the formatter accept a missing value? — options: A) text only, B) accept a missing value and return it unchanged — recommended: A, because the dashboard always has text and the checkout already handles a missing phone. Moving to B later would not break callers that pass text.
- **Q2** (OQ2) Ordinary or non-breaking spaces? — options: A) ordinary, B) non-breaking — recommended: A, because it matches the user's example and the demo orders. B would need a change to AC1 through spec-creator.
- **Q3** (OQ3) What is the public name? — options: A) `formatUkrainianPhone`, B) another name — recommended: A, because it matches the feature slug and the package's English names. Renaming is cheap until the first app imports it.
- **R1** The api, checkout, dashboard and landing apps depend on this package, and the verification above covers only the package itself, as the user asked. The change only adds an export, so the risk is low; CI runs `pnpm check-types` and `pnpm test` for the whole repository on the pull request (`.github/workflows/ci.yml:32-36`).
- **R2** The user has reviewed neither the spec text nor this plan; both approvals were given in advance. A short read of AC1–AC5 before merging is enough.
- Not in this plan: requirements (spec-creator) · architecture review (architecture-reviewer) · security review (the user) · using the formatter in the dashboard and checkout (a later feature) · updating `docs/architecture-map.md:78`, which describes the package as "zod schemas" only.
