# [id]

## Purpose

One product's detail page, in Vivino's order: a category-tinted hero (tile, brand, name,
score, "Rate it" stars, "Want to try", and `StockPanel` with the latest community stock
report and a link to the maker's shop), "What does it taste like?" (`ProductInsights`),
"Where to buy" (`WhereToBuy`, approved vendors' listings; only while `MARKETPLACE_ENABLED` is on and the tea has an offer), facts, photos, and `CommunityReviews` (the `#rate` anchor sign-in returns to). The product, its reviews, its latest stock report and its
offers load from Supabase in parallel; an unknown id 404s. A tea awaiting review shows "Awaiting review"
under its badges (like Vivino's "processing" label on an unmatched scan); a rejected one,
visible only to the taster who added it, says it was not added to the catalogue. Rating and want-to-try appear only on catalogue teas
or, for a tea awaiting review, to whoever added it; stock and "Where to buy" only on catalogue
teas. A malformed id 404s before any query. A merged duplicate forwards permanently to the tea
it repeated, and a rejected tea shows the admin's reason to whoever added it. `generateMetadata` titles
the page "Name · Brand", describes its rating, builds link-preview metadata through `share`'s `teaMetadata` (Open Graph and a large Twitter card; the image is the `opengraph-image` file beside the page: the tea's photo or a drawn tin, name, maker, category chip and rating) and keeps teas
outside the catalogue out of search engines; the product read is shared with the page through
React `cache`. Signed-in tasters who have not rated the tea see `MatchSummary`. A "Harvests" section compares editions. A signed-in taster who has opened this tea (stash `opened_on`) sees `FreshnessHint` under the hero buttons. Each review carries
`ReviewReactions` (likes, comments, report), loaded with the page.

Under the photo, a muted "Photo: <credit>" caption shows when the tea has both a photo and a credit.

An unrated tea shows one quiet "Not yet rated" line in place of the score numeral, stars and count, and `StockPanel` renders only when a stock report exists or the visitor is signed in.

Tasting photos load lazily. It has no `loading.tsx`: streaming would send a merged tea's redirect and a missing tea's `notFound()` as a 200.

The hero is compact on phones (a 160px image well, tighter gaps) and the content sections stack closer together below `sm`.

A "Goes well with" section (`pairing`'s `GoesWellWith`) follows the where-to-buy links: up to four sweets a tea house itself pairs with the tea's category (and, for matcha, not for lattes or baking), each with a source link; it is absent when no sourced rule fits.

For catalogue teas the page adds a "Great value" badge under the rating, a row of data-backed highlights ("Highest rated from Uji") above the insights and a "Similar teas" shelf at the end; each is absent when the data is too thin.
When the maker has any row in `shop_locations`, a small "Where to buy in person" link to `/shops?brand=<maker>` follows the online offers; without a shop it is absent.
The Price fact in the facts table carries a price trend when `tea_price_history` holds two or more prices for the tea: a sparkline of price per gram and a line such as "Up 12% since Mar 2026". The history read is an extra: a failed read or a missing table shows no trend.

A catalogue tea also emits `Product` JSON-LD (`teaJsonLd`); `aggregateRating` appears only once the tea has a rating, and a tea awaiting review emits none.

A rejected tea's page tells a signed-in person their tastings of it are still in My drinks.

## Contents

- `opengraph-image.tsx`
- `page.test.tsx`
- `page.tsx`

## Parent

[products](../README.md)
