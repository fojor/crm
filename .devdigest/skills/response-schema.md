# Response schema

Consumers read outputs and assume the shape they saw yesterday. On the output
side the rule is the reverse of inputs: you may ADD, you may not TAKE AWAY or
LOOSEN.

## Flag
1. **Field removed or renamed** in a response, return type or event payload —
   consumers read `undefined`.
2. **Required → optional / nullable** — `name: z.string()` →
   `z.string().nullable()`; consumers that call `.toUpperCase()` crash.
3. **Type changed** — number ↔ string, object → array, single → list,
   `id: number` → `id: string`.
4. **Format changed with the same type** — ISO date → epoch, cents → decimal
   units, `snake_case` keys → `camelCase`, enum casing.
5. **New enum / union value in an output** — consumers with an exhaustive
   `switch` or a strict schema reject it.
6. **Schema ≠ serializer** — the declared response schema and what the handler
   actually returns disagree (drift).
7. **Envelope changed** — a bare array is now wrapped (`{ items, nextCursor }`),
   or an error body changes shape.

## Do not flag
- A new optional field added to an output.
- Making an output field stricter (optional → always present).
- Internal DTOs that never cross the boundary.

## Severity
CRITICAL — 1–4, and 7 on a public route.
WARNING — 5, 6, or any item when consumers are unknown.

## Example

Bad — three breaks in one response:
```ts
const UserResponse = z.object({
  id: z.string(),                    // was z.number()
  emailAddress: z.string(),          // was `email`
  createdAt: z.number(),             // was ISO string
  name: z.string().nullable(),       // was required
});
```

Good — additive, old fields keep their type and meaning:
```ts
const UserResponse = z.object({
  id: z.number(),
  email: z.string(),
  /** @deprecated use `email`; removed in v3 */
  emailAddress: z.string().optional(), // new, optional
  createdAt: z.string().datetime(),
  createdAtEpoch: z.number().optional(),
  name: z.string(),
});
```

In the finding, show the field's BEFORE → AFTER and what the consumer code
does with it ("`user.name.trim()` throws when `name` is null").