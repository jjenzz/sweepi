# Disallow reading data attributes to coordinate parts (`no-data-attribute-reads`)

Parts of a UI coordinate through React's primitives (props, state, context, events and ref callbacks), not through the DOM. Annotating the DOM is fine, and so is reading an element for what it is, such as its `role` or whether it can take focus. Using the DOM as a communication layer between parts is not. This rule catches the most common form of that: reading `data-*` attributes that a part rendered to learn its state or what happened.

## Why

A data attribute shows what React last committed, not the current state. Code that reads `data-open` right after `setOpen(true)`, or while a transition is pending, sees the old value, and making it current takes `flushSync`, which opts the update out of batching and transitions. It also ties behaviour to styling output: renaming or dropping an attribute for styling silently breaks the code that reads it. The state the attribute reflects already exists in React, so take it as an input, or have its owner report the event.

## Rule Details

- **Reported**:
  - `getAttribute`, `hasAttribute` and `getAttributeNode` calls whose name starts with `data-`.
  - `querySelector`, `querySelectorAll`, `closest` and `matches` calls whose selector contains `[data-`.
  - Reading `element.dataset`.
- **Allowed**:
  - Rendering data attributes in JSX, `setAttribute('data-…')`, and assigning to or deleting from `dataset`.
  - Reading other attributes such as `role`.
  - Dynamic attribute names the rule cannot read.

## Options

This rule has no options.

## Examples

### Incorrect

```ts
const opening = popup.hasAttribute('data-starting-style');
const open = popup.dataset.open !== undefined;
const owner = target.closest('[data-rootownerid]');
```

### Correct

```tsx
function usePopupSize({ open, transitionStatus }: { open: boolean; transitionStatus: string }) {
  const opening = transitionStatus === 'starting';
  // ...
}

<Popup data-open={open ? '' : undefined} />;
```

## How To Fix

1. Find the component that owns the state the attribute reflects.
2. Pass that state down as an input, or have its owner report the change as an event (`onOpenChange`, a ref callback).
3. Do not replace the attribute with a class, inline style or other DOM marker; that keeps the DOM as the communication layer.
