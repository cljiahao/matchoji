# hooks

## Purpose

`useWishlist` / `useWishlistToggle`: optimistic want-to-try state shared through one cache
entry; signed-out visitors get the sign-in dialog instead of a toggle.

`useSavedDrinkToggle` does the same for one café drink, over its own cache entry (`drink-wishlist`); `loaded` is false until the saved ids are known.

## Contents

- `index.ts`
- `use-saved-drinks.ts`
- `use-wishlist.ts`

## Parent

[journal](../README.md)
