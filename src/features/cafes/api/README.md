# api

## Purpose

Supabase reads and writes, server-safe, tested against the recording fake client (`test/support/fake-supabase.ts`). Columns are named, never `select('*')`, because `cafes` and `drinks` grant columns individually (`added_by`, `review_note` and `reviewed_at` are not readable). A missing table (`isMissingTable`: 42P01, PGRST205) returns empty instead of throwing.

`listCafes` (a city, optionally one area or taster-reviewed only) and `getCafePage` return approved, un-merged cafés with scores from the `cafe_ratings` and `drink_ratings` views. `getDrinkPage` returns the café's coordinates and address for directions, and also reads the drink's reviews through the `drink_reviews` function and splits them into trusted-taster and community reviews. The top lists read the `drink_ranks` view, which holds each approved drink with its city, base, style, whether it qualifies (at least one taster review or three community reviews) and its rank score. `readRanked` filters it, orders taster-reviewed drinks first, then score, then review count, then name, never recency, and asks for an exact count and one range of ids; the drinks are then hydrated by id in that order. `listSimilarDrinks` is the same base and style in the same city, drink excluded, best rated first. No list is built from a capped read, so a cap never drops arbitrary drinks or understates a total. The one ceiling left is `cityDrinks` (1000 drinks, taken after ranking, wrapped in `cache()`), which feeds the latest taster drink reviews. The `drink_reviews` function read is capped at 100 reviews, and `taster_disclosed_count` from `cafe_ratings` feeds the disclosure count. A missing `drink_ranks` view yields empty lists. `latestTasterReviews` and `listLatestTasterDrinkReviews` give each person's latest trusted-taster review per drink, latest tasted first (the later entry wins a tie), ordered that way in the `latest_reviews` query because each batch is capped. A merged café or drink is followed to its final survivor in one redirect (at most 5 hops; a loop or longer chain is missing, a rejected or unreadable final survivor falls back as before). A missing `drink_reviews` function or `public_profiles` view yields no reviews or names rather than an error, and `listCafes` still lists cafés, unscored, when `cafe_ratings` is missing. `listCafeSitemapEntries` lists approved cafés and drinks, reading past PostgREST's 1000-row cap page by page. `listCities` returns the two fixed cities; it is service-only and not exported from the barrel (pages read `lib/city.ts`). Drink styles are latte, straight, float and other; temperature is the separate serving value.

`countDrinks` is a row count of one city's drinks of one base, for home's tiles. `listHomeLattes` reads `listDrinksPage` for lattes and keeps four, at most one unranked drink per café, reading up to five pages when one café fills them.

`listDrinksPage` is the Drinks page query: a city, optionally base, style and area, 20 a page, with the total and whether each drink qualifies. It orders qualifying drinks as the top lists do, then priced ones, then by name, using the `list_*` columns of `drink_ranks` (migration `20261230000000_drink_wishlist.sql`, which must be applied first). Unknown filter values are ignored. `listDrinkFilterOptions` returns the styles and areas that have drinks for a city and base.

`cafes-search.ts` backs the logging flow: `searchCafes` lists approved cafés plus the searcher's own pending ones (merged duplicates skipped), the chosen city first, `findCafeBySlug` and `findDrinkBySlugs` resolve a link's slugs, `isMyCafe` and `isMyDrink` ask the `my_cafes` / `my_drinks` views whether the viewer added a row, `searchDrinks` a café's drinks, and `loadIsTrustedTaster` reads the badge from `public_profiles` (false on error). `cafes-mutations.ts` holds the writes, which go through RLS and the database checks: `createCafe`, `createDrink`, `createDrinkReview` and `updateDrinkReview`. Slugs and currency are set by database triggers, and the taster fields are sent as typed because the database stamps and enforces who is a trusted taster. A pending-cap or daily-cap error (`P0001`), a duplicate café (`23505` naming `cafes_city_name_area_key` on `createCafe`) and a duplicate drink (`23505` naming `drinks_cafe_name_key` on `createDrink`) become a `FriendlyError` whose message is meant for the person; a `23505` on any other constraint is rethrown.

`updateDrinkReview` throws `RowNotChangedError` (from the reviews feature) when no row changed, since row-level security hides a row it refuses rather than raising. `drinkReviewErrorMessage` turns a failed rating save into words for the person: Postgres 42501 (denied) and 23514 (a check refused a value) and a vanished row each get a friendly line, a `FriendlyError` passes through, and anything else is generic.

`listCafePhotos` (`cafe-photos.ts`) reads the photo link and credit for many cafés at once from `cafe_photos`, building each link from the stored path. `listCafes`, search and `getCafePage` carry the result; while the table is missing (migration `20270101000000_cafe_photos.sql`) they carry none. The photo is not part of `CAFE_COLUMNS`, so the café reads never depend on that table.

## Contents

- `cafe-photos.test.ts`
- `cafe-photos.ts`
- `cafes-mutations.test.ts`
- `cafes-mutations.ts`
- `cafes-search-spelling.test.ts`
- `cafes-search.test.ts`
- `cafes-search.ts`
- `cafes-service.test.ts`
- `cafes-service.ts`
- `site-search.test.ts`
- `site-search.ts`: approved, unmerged cafés and drinks in every city by name, for `/search`, each hojicha spelling found by any of the others (as in the pickers); drink matches come from `drink_ranks`, so the café rule applies before the limit
- `index.ts`

## Parent

[cafes](../README.md)
