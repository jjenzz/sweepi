# Disallow flag arguments (`no-flag-arguments`)

Forbid boolean parameters that choose what a function does.

## Why

A flag argument makes one function do two jobs, and the call hides which one it does. `cancelOrder(order, true)` could refund the customer, skip the email or force the cancellation. A reader has to open the function to find out.

Separate functions say what the caller wants: `cancelOrder(order)` and `cancelAndRefundOrder(order)`.

A boolean isn't a flag when it is a fact the function needs. When `formatPrice` needs to know whether a price includes tax, the caller isn't choosing a job. It is passing on something it already knows. See Martin Fowler's [FlagArgument](https://martinfowler.com/bliki/FlagArgument.html).

## Rule Details

- **Target**: Boolean parameters that callers treat as a switch:
  - optional parameters, or ones with a `true` or `false` default
  - required parameters that receive a literal `true` or `false` in the same file (needs type information)
- **Reported**: The parameter decides a branch, such as an `if`, ternary, loop, `switch` or `flag && work()` statement. This includes branches decided through a constant, such as `const skip = !flag`.
- **Allowed**:
  - Booleans the function only stores, returns or passes on.
  - Required booleans that receive state, such as `formatPrice(amount, order.includesTax)`.
  - A required boolean on a shared implementation, when the literals only come from named functions that do nothing but call it.

## Options

This rule has no options.

## Examples

### Two jobs behind one name

Incorrect:

```ts
function cancelOrder(order: Order, shouldRefund = false) {
  order.status = 'cancelled';
  if (shouldRefund) refundPayment(order.payment);
}

cancelOrder(order, true);
```

Correct:

```ts
function cancelOrder(order: Order) {
  order.status = 'cancelled';
}

function cancelAndRefundOrder(order: Order) {
  cancelOrder(order);
  refundPayment(order.payment);
}

cancelAndRefundOrder(order);
```

### A flag that only picks a value

Incorrect:

```ts
function createThumbnail(image: Image, isLarge: boolean) {
  return resize(image, isLarge ? 640 : 160);
}

createThumbnail(image, true);
```

Correct:

```ts
function createThumbnail(image: Image, width: number) {
  return resize(image, width);
}

createThumbnail(image, 640);
```

### A flag the function can work out

Incorrect:

```ts
function getShippingCost(order: Order, isFree: boolean) {
  return isFree ? 0 : order.weight * RATE;
}

if (order.total > 50) getShippingCost(order, true);
```

Correct:

```ts
function getShippingCost(order: Order) {
  const isFree = order.total > 50;
  return isFree ? 0 : order.weight * RATE;
}
```

### Two jobs that share most of their steps

When splitting would duplicate the shared steps, keep the flag on an implementation that only named functions call.

Correct:

```ts
function publishPost(post: Post) {
  return savePost(post, true);
}

function saveDraft(post: Post) {
  return savePost(post, false);
}

function savePost(post: Post, isPublic: boolean) {
  validate(post);
  if (isPublic) notifySubscribers(post);
  return database.save(post);
}

export { publishPost, saveDraft };
```

### A boolean that is state

The rule allows a separate boolean here, but prefer an object that keeps it with the data it describes. Every call then names the value.

Correct:

```ts
interface Price {
  amount: number;
  includesTax: boolean;
}

function formatPrice({ amount, includesTax }: Price) {
  return includesTax ? `${amount} inc. tax` : `${amount} + tax`;
}

formatPrice(order.price);
```

## How To Fix

1. If the flag picks between two jobs, write a named function for each and let callers choose.
2. If the flag only picks a value, pass that value.
3. If the function can work the answer out from its other arguments, do that inside the function.
4. If the two jobs share most of their steps, put named functions in front of a shared implementation, and export only the named functions.
5. If the boolean is state, prefer passing it in a named object with the data it describes.
6. Do not hide a flag from this rule by making it required, moving it into an options object or replacing it with a two-value string. `cancelOrder(order, { shouldRefund: true })` still does two jobs.
