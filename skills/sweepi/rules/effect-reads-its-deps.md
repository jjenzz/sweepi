# Require an effect's body to read every dependency it lists (`effect-reads-its-deps`)

An effect's dependency array lists what its body depends on. It is not a way to signal a change and trigger the effect, so every value in the array must be read by the body.

## Why

When a dependency is only there to re-run the effect, the array stops describing the body. The body keeps working with a value it reads some other way, usually from a callback's closure, and nothing connects the two: when the body or the callback stops needing the value, the effect still re-runs on it for no reason, and no lint tells anyone.

`react-hooks/exhaustive-deps` reports values an effect reads but does not list. It does not report values an effect lists but does not read, because React allows extra effect dependencies. This rule covers that direction.

## Rule Details

- **Target**: `useEffect`, `useLayoutEffect` and `useInsertionEffect` calls, including `React.useEffect`, plus any hook matched by the `settings['react-hooks'].additionalEffectHooks` pattern that `react-hooks/exhaustive-deps` uses (`configs.react` sets it to `^useIsoLayoutEffect$`).
- **Checked**: effects whose callback is an inline function and whose dependencies are an inline array.
- **Reported**: a dependency (`value` or `props.value`) that the effect body, including functions it declares and its cleanup, never reads.
- **Allowed**:
  - Reading the listed path or a longer one: `props.open` is read by `props.open` and `props.open.now`.
  - Reading the whole object: `props.open` is read by `log(props)`.
  - Module and global values, which `react-hooks/exhaustive-deps` already reports.
- A variable the body declares with the same name is a different value and does not count as reading the dependency.

## Options

This rule has no options. It reads `settings['react-hooks'].additionalEffectHooks` for extra effect hooks.

## Examples

### Incorrect

```ts
useIsoLayoutEffect(() => {
  // handleValueChange reads `value` from its own closure
  handleValueChange();
}, [value, handleValueChange]);

useEffect(() => {
  measure();
}, [open, transitionStatus]);
```

### Correct

```ts
useIsoLayoutEffect(() => {
  handleValueChange(value);
}, [value, handleValueChange]);

useEffect(() => {
  measure(open, transitionStatus);
}, [open, transitionStatus]);
```

## How To Fix

1. If the body calls something that needs the value, pass the value in as an argument so the body reads it: `handleValueChange(value)`, not `handleValueChange()` with the callback reading `value` from its closure.
2. If the body does not need the value, remove it from the array.
3. Do not read the value in the body only to silence this rule (for example `void value;`), and do not suppress `react-hooks/exhaustive-deps` to keep a value in the array. If the effect must run when something happens, start that work from the event that causes it instead.
