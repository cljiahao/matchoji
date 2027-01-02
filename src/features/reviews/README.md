# reviews

## Purpose

Rating a product: the star input, review list/item display, photo upload (redrawn first, so
hidden data such as location is not stored), and the combined
search-or-create-then-rate dialog that drives the whole flow.

`types.ts` also defines `PrepPreset` (a recipe's brew settings for the form); its `Review` carries `authorId` (null once the author deleted their account) so names
can link to profiles, and `edition` (harvest year and flush, tea's vintage).

`Review` also carries the drink-review fields: `productId` is null and `drinkId` set on a café drink's review, with `byTrustedTaster`, `instagramUrl`, `disclosure` (`Disclosure`: none, invited, gifted, paid), `teaStrength` and `roast`. Exactly one of `productId` and `drinkId` is set. `DrinkSummary` (a drink's name, base and café) is what consumers join onto a drink review.

## Contents

- `api/`
- `components/`
- `hooks/`
- `index.ts`
- `lib/`
- `schemas/`
- `types.ts`

## Connectivity

`schemas/` and `types.ts` define review data; `api/` reads/writes it (plus Storage for
photos); `hooks/` wraps `api/` and `products`' API in TanStack Query; `components/`
(`LogTastingDialog` above all, which also hosts `label-scan`'s "Scan label" button) composes both into the end-to-end rating flow. `lib/` holds
the tasting vocabulary, review summaries, sign-in drafts and display helpers. `types.ts`'s
`Review` carries flavour notes, a taste profile, preparation and the tasting date.

## Parent

[features](../README.md)
