# hooks

## Purpose

TanStack Query wrappers over `api/`. `useCafeSearch` and `useDrinkSearch` debounce 250ms and report `isSearching` across the debounce window, so "no match" is never shown for a query not yet sent; both key by user because the results include the searcher's own pending items, the café search lists the visitor's chosen city first, and the drink search waits for a café. `useCreateCafe`, `useCreateDrink`, `useLogDrinkReview` and `useUpdateDrinkReview` are the writes; the review hooks upload the photo first and remove it again if the review fails, and an edit that replaces a photo removes the old file. The upload redraws the photo, and one that cannot be redrawn fails with `PhotoError` before anything is saved. A new rating also marks the saved-drink queries stale, since the database unsaves a rated drink. `useIsTrustedTaster` returns `isTaster` (undefined until known, so the rating form never flashes the wrong fields), `isError` and `refetch`; it refetches on every mount and does not guess false on a failed read.

`useCafeStatus` looks up whether a café is still awaiting approval, for the drink-page log flow that only has its name.

`useCreateCafe` and `useCreateDrink` drop the cached `cafe-search` (and, for a drink, `drink-search`) queries on success, so a new row shows up in the pickers at once.

## Contents

- `index.ts`
- `use-cafe-search.query.ts`
- `use-cafe-search.test.tsx`
- `use-cafe-status.query.ts`
- `use-create-cafe.mutation.ts`
- `use-create-drink.mutation.ts`
- `use-create-mutations.test.tsx`
- `use-drink-search.query.ts`
- `use-log-drink-review.mutation.ts`
- `use-log-drink-review.test.tsx`
- `use-trusted-taster.query.ts`
- `use-update-drink-review.mutation.ts`

## Parent

[cafes](../README.md)
