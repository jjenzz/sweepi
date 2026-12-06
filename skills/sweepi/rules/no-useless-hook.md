# Disallow use\* functions that do not call any React hook (`no-useless-hook`)

Functions named `use*` should follow the React hooks convention: they must call at least one hook. A hook call is any call to `use` or a `use*` function, whether a React built-in (`useState`, `useMemo`, `useSyncExternalStore`, `use`, ...), a member call such as `React.useContext(...)`, or another custom hook such as `useTheme()`. Otherwise, the `use` prefix is misleading and should be removed.

## Why

Hook names communicate behavior and constraints to readers and tooling.
If `use*` functions are not real hooks, the API becomes misleading and harder to reason about.

## Rule Details

- **Forbidden**: Functions named `use*` (e.g. `useUser`, `useData`) that do not call any hook.
- **Allowed**: Functions named `use*` that call at least one hook anywhere in their body, including inside expressions such as `React.useContext(Ctx) as Value` or `useItems().length === 0`.
- A hook call is a call whose callee is named `use` or `use*` (e.g. `useState()`, `React.useContext()`, `use(promise)`, `useTheme()`).

## Options

This rule has no options.

## Examples

### Incorrect

```ts
function useUser() {
  return fetchUser();
}

const useFormatDate = (d: Date) => d.toISOString();

function useConfig() {
  return { theme: 'dark' };
}
```

### Correct

```ts
function useUser() {
  const [user, setUser] = useState(null);
  useEffect(() => {
    fetchUser().then(setUser);
  }, []);
  return user;
}

const formatDate = (d: Date) => d.toISOString();

function useConfig() {
  const config = React.useContext(ConfigContext);
  return config;
}

function useIsEmpty() {
  return useItems().length === 0;
}
```

## How To Fix

1. If the function is not a hook, rename it to remove the `use` prefix.
2. If it should be a hook, add real hook usage, such as a built-in React hook (`useState`, `useContext`, `useMemo`, ...) or another custom hook.
3. Keep naming aligned with behavior.

```ts
// before
function useConfig() {
  return { theme: 'dark' };
}

// after (non-hook utility)
function getConfig() {
  return { theme: 'dark' };
}
```
