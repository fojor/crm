# Breaking change

A public contract is anything a consumer outside this deployable unit depends
on: HTTP routes, exported functions/types of a shared package, event and
webhook payloads, CLI flags, env vars, persisted formats. Consumers upgrade on
their own schedule, so a break reaches production before they adapt.

## Flag
1. **Removed** — an endpoint, method, request field, query param, header,
   exported symbol, enum value or event type disappears.
2. **Renamed** — same element under a new name with no alias (`:id` → `:userId`,
   `getUser` → `fetchUser`, `ORDER_PAID` → `ORDER_SETTLED`).
3. **New required input** — a request field, param, header or function argument
   that old callers don't send and that has no default.
4. **Input narrowed** — optional → required, stricter validation (shorter
   `max`, tighter regex), an accepted enum value removed, positional arguments
   reordered.

## Do not flag
- Elements introduced in this same PR.
- Private / non-exported code whose every caller is updated in this PR and ships
  in the same deployable unit (check "Callers of changed symbols").
- Additive changes: a new optional input with a backward-compatible default.

## Severity
CRITICAL when the element is clearly public (registered route, exported from
the package entry, documented event) and no compatibility path exists.
WARNING when you cannot tell whether external consumers exist.

## Anchor
Cite the new-side line of the contract definition (route registration, schema,
export). For a pure deletion, cite the nearest surviving line of the same
schema or router — a finding outside a diff hunk is dropped.

## Example

Bad — the rename and the new required param break every existing caller:
```ts
// before: app.get('/users/:id', ...)
app.get('/users/:userId', {
  schema: { querystring: z.object({ include: z.string() }) }, // now required
}, async (req) => getUser(req.params.userId, req.query.include.split(',')));
```

Good — the old route keeps working and the new input is optional:
```ts
app.get('/users/:userId', {
  schema: { querystring: z.object({ include: z.string().optional() }) },
}, handler);
app.get('/users/:id', { schema: { deprecated: true } }, legacyHandler); // alias
```

In the finding, name the client-visible failure ("`GET /users/42` now 404s
for old clients") and suggest the compatible path.