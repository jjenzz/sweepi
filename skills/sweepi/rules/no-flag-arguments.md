# Disallow flag arguments (`no-flag-arguments`)

Forbid boolean parameters that choose what a function does.

## Why

A flag argument means one function does two jobs. The call site hides which one runs: `memoize(create, true)` says nothing without opening `memoize`. Each extra flag also doubles the paths through the function.

## Rule Details

- **Target**: Boolean parameters that callers treat as a switch:
  - optional parameters, or ones with a `true` or `false` default
  - required parameters that receive a literal `true` or `false` in the same file
- **Reported**: The parameter decides a branch, such as an `if`, ternary, loop, `switch` or `flag && work()` statement. This includes branches decided through a constant, such as `const skip = !flag`.
- **Allowed**:
  - Booleans the function only stores, returns or passes on.
  - Required booleans that receive state, such as `getSide(side, isRtl)`.

## Options

This rule has no options.

## Examples

### Incorrect

```ts
function loadUser(id: string, force = false) {
  if (force) return fetchUser(id);
  return cache.get(id) ?? fetchUser(id);
}

loadUser(id, true);
```

### Correct

```ts
function loadUser(id: string) {
  return cache.get(id) ?? fetchUser(id);
}

fetchUser(id);
```

## How To Fix

1. If the flag picks between two jobs, write a named function for each and let callers choose.
2. If the flag only picks a value, pass that value: `memoize(create, limit)` instead of `memoize(create, isSmall)`.
3. If the flag only adds work before or after the shared part, leave that work to the caller that needs it.
4. Do not make the parameter required, move it into an options object or replace it with a two-value string to hide it from this rule. The function still does two jobs.
