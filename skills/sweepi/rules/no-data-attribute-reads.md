# Disallow reading data attributes from the DOM (`no-data-attribute-reads`)

Data attributes are for styling and the public contract. Do not read them in code to learn another part's state or what happened.

## Why

React coordinates behaviour through props, state, context, events and ref callbacks. Reading `data-open` or `data-starting-style` off an element to find out whether it is open adds a second communication layer that has to be kept in sync with React's, and it loses React's batching, time slicing and transitions. The state the attribute reflects already exists in React; take it as an input, or have its owner report the event.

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
