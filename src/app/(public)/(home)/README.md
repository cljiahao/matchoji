# (home)

## Purpose

A route group with no URL segment: the home page and its skeleton. It exists so `loading.tsx` wraps only the home page. A `loading.tsx` higher up would stream every page below it with a 200 before it could redirect or call `notFound()`.

The home page has its own `generateMetadata`: title, description and a canonical `/?city=<city>` for the resolved city (query, else cookie, else Singapore).

Signed out, top to bottom: the heading and city switch, the Hojicha and Matcha tiles with each tea's drink count (`base-tiles.tsx`), the latest trusted-taster verdict, the hojicha and matcha latte lists (`latte-list.tsx`), and the "Make it at home" strip with the tea count. Signed in, the heading changes, "You want to try" (`saved-to-try.tsx`, up to four saved drinks of the city) sits under the tiles and "From people you follow" under the lists. Every section without content hides; a city with no drinks shows one line and the rating button in place of the tiles.

A latte list is titled "Top …" only when every drink in it is ranked; the order and the one-unranked-drink-per-café rule are `listHomeLattes` in `features/cafes`. The verdict, saved list, followed feed and tea count are extras, so a failed read is logged and hides that section (or drops the figure) instead of failing the page. Rating a saved drink removes it from the list, so its dialog is `RateFromList`, mounted above the list even when empty (`rate-saved.test.tsx`). `log-drink-button.tsx` is the "Rate a drink" prompt shared by home, Tasters and Search.

## Contents

- `base-tiles.tsx`
- `latte-list.tsx`
- `loading.tsx`
- `log-drink-button.tsx`
- `page.test.tsx`
- `page.tsx`
- `rate-saved.test.tsx`
- `saved-to-try.tsx`

## Parent

[(public)](../README.md)
