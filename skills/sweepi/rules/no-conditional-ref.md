# Disallow refs attached only while a condition holds (`no-conditional-ref`)

Attach a ref for as long as its element exists. Do not pass `open ? someRef : null` or `open && someRef` as a `ref`, or into a ref-merging helper.

## Why

A ref callback runs when its element attaches or detaches. A conditional ref turns a state change into a detach, so the receiver has to guess what the detach means ("content closed", "value changed"). A detach can also happen for no domain reason: React detaches and re-attaches a ref whenever its identity changes, and ref merging re-runs every merged ref when any one of them changes. Report the domain event explicitly instead, from the code that handles it.

## Rule Details

- **Reported**:
  - A JSX `ref` whose value is a ternary or `&&` expression.
  - A ternary or `&&` argument to `useMergedRefs`, `useForkRef` or `mergeRefs`.
- **Allowed**: a plain ref, a merged ref, and a nullish fallback such as `forwardedRef ?? localRef`.

## Options

This rule has no options.

## Examples

### Incorrect

```tsx
<NavigationMenuContent ref={open ? activeContentRef : null} />;

const mergedRef = useMergedRefs(forwardedRef, open ? contentRef : undefined);
```

### Correct

```tsx
<NavigationMenuContent ref={activeContentRef} />;

const mergedRef = useMergedRefs(forwardedRef, contentRef);
```

## How To Fix

1. Attach the ref unconditionally.
2. If the receiver needs to know about the change the condition stood for (for example the content closing), report it as an event from the code that handles it, such as an `on*` handler the owner calls, or pass the state as an input.
3. If the ref only exists in some setups (for example a ref from an optional parent), have the receiver ignore elements it does not need instead of switching the ref off.
