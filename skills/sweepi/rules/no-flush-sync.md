# Disallow flushSync (`no-flush-sync`)

Forbid `flushSync` from `react-dom`.

## Why

`flushSync` forces React to commit synchronously so the caller can measure or act on the result straight away. That couples the caller to React's commit timing: the code is only correct while the commit happens at that moment and in that order, and it opts the update out of React's batching, time slicing and transitions.

## Rule Details

- **Reported**:
  - Importing `flushSync` from `react-dom`, under any local name.
  - Reading `flushSync` from a default or namespace import of `react-dom` (`ReactDOM.flushSync`, `ReactDOM['flushSync']`, `const { flushSync } = ReactDOM`).
- **Allowed**: `flushSync` members of other modules and objects.

## Options

This rule has no options.

## Examples

### Incorrect

```ts
import * as ReactDOM from 'react-dom';

function handleValueChange(next: string) {
  const previousSize = measure(popup);
  ReactDOM.flushSync(() => setValue(next));
  transitionSize(previousSize, measure(popup));
}
```

### Correct

```tsx
function handleValueChange(next: string) {
  previousSizeRef.current = measure(popup);
  setValue(next);
}

// React calls this once the new content's element is attached.
const contentRef = React.useCallback((element: HTMLElement | null) => {
  if (element) transitionSize(previousSizeRef.current, measure(element));
}, []);
```

## How To Fix

1. Read what you need before the update, such as measuring the old layout in the event handler before setting state.
2. React to the commit through a ref callback on the element that changed, or a layout effect on the value that changed, instead of forcing the commit.
3. Do not move the `flushSync` call into a helper to hide it from this rule; the helper still forces a synchronous commit.
