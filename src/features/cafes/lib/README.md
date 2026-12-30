# lib

## Purpose

`city.ts` holds the two cities and `resolveCity` (`?city=` beats the `matchoji-city` cookie, which beats Singapore; unknown values are ignored); `currentCity` applies it in the browser. `restore-focus.ts` sends focus back to the button that opened a log dialog, or to `main` once it is gone. `log-intent.ts` writes and reads the `log`, `logCafe`, `logDrink` and `logName` (a typed café name) query params that carry a rating across sign-in. `dialog-class.ts` is the log dialog's shared shape, with a 44px close control. `hrefs.ts` builds `/cafes/<slug>` and re-exports the one `drinkHref` from `reviews`; `directionsHref` builds the Google Maps search for a café, by coordinates when known. `slug.ts` validates route params. `format.ts` writes prices in each city's own currency. `labels.ts` has the base, style and serving labels. `pins.ts` turns cafés with coordinates into map pins. `rank.ts` holds the top-list threshold and the ranking comparison. `drink-lists.ts` builds the Drinks page's shareable addresses (`drinksHref`) and plain titles (`drinksTitle`, which never says "Top", since its lists include unrated drinks), and maps the retired `/top/<city>-<base>-<style>` slugs, iced-latte ones included, back to their filters. `drink-filters.ts` reads the Drinks page's query with Zod, dropping unusable values.

`cityHref(path, city)` builds the `?city=` URL used for canonicals and the sitemap.

## Contents

- `city.test.ts`
- `city.ts`
- `dialog-class.ts`
- `drink-filters.test.ts`
- `drink-filters.ts`
- `drink-lists.test.ts`
- `drink-lists.ts`
- `format.test.ts`
- `format.ts`
- `hrefs.test.ts`
- `hrefs.ts`
- `index.ts`
- `log-intent.test.ts`
- `log-intent.ts`
- `labels.ts`
- `pins.ts`
- `rank.ts`
- `restore-focus.ts`
- `slug.ts`

## Parent

[cafes](../README.md)
