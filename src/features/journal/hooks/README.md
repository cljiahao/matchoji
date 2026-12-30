# hooks

## Purpose

`useWishlist` / `useWishlistToggle`: optimistic want-to-try state shared through one cache
entry; signed-out visitors get the sign-in dialog instead of a toggle.

`useSavedDrinkToggle` does the same for one café drink, over its own cache entry (`drink-wishlist`).

`useListedDrinkToggle` is for a row the server already listed as saved: it ignores the fetched ids, which may have failed or be stale, and reports `takenOff` only for its own removal. A change made in this browser, by either hook, holds against lists the server made before it (`listedAt`) and gives way to any made after.

## Contents

- `index.ts`
- `use-saved-drinks.ts`
- `use-wishlist.ts`

## Parent

[journal](../README.md)
