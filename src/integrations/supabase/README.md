# supabase

## Purpose

Supabase client wiring: browser client, server (RSC/route handler) client, session-refresh
middleware and hand-written database types. All three clients read their settings through
`env.ts`'s `supabaseEnv()`, which throws a clear "Supabase is not configured" error when the
URL or key is missing; there is no offline fallback, so local dev needs `.env.local`. Clients authenticate with the publishable key
(`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `sb_publishable_...`), Supabase's replacement for
the legacy anon key; no secret key is used. `middleware.ts`'s `updateSession` is called from `src/proxy.ts`. `clients.test.ts` checks the cookie
wiring with `@supabase/ssr` mocked.

`select-in.ts` splits a long `.in()` id list into batches of 100 (PostgREST puts the list in
the URL) and merges the rows; every service with an open-ended id list uses it.

`database.types.ts` now includes the `drink_ranks` view (ranked, qualifying drinks per city, base and style) and the `taster_stats` view (a taster's drink-review count and latest review), both from `20261112000000_cafe_read_perf.sql`.

`database.types.ts` has `drink_wishlist` and the `area`, `list_score`, `list_count` and `list_priced` columns of `drink_ranks` (`20261230000000_drink_wishlist.sql`).

`database.types.ts` covers the tasting-journal columns, `wishlist` and the regions'
`matcha_supply` / `hojicha_supply` levels (`SupplyLevel`), `tea_production_stats`, `stock_reports` (`StockStatus`),
`products.shop_url`, `products.status` (`ProductStatus`) and `added_by`, the `latest_reviews`
view, `profiles.is_admin`, `review_note` and `merged_into`, the admin functions,
`search_teas` and `delete_my_account` under `Functions`, a nullable `reviews.user_id` (for
deleted accounts), `profiles.is_public`, `follows`, `blocks` and `following_feed`, `review_likes`, `review_comments`,
`notifications` (`NotificationKind`), `content_reports` (`ReportTarget`) and `resolve_report`, review editions (`Flush`), the
`edition_ratings` view and the want-to-try stash columns, `health`, `product_reviews` (with
`author_private`) and `is_public_profile`, product prices (`price_sgd`, `pack_grams`, `PriceBand`),
the `tea_prices` view and `set_tea_price`, `lesson_progress`, the `catalogue_teas` and `tea_taste_profiles` views, and `vendors` (`VendorStatus`) and `listings`; `orders` (dormant until checkout) and `audit_log`
(trigger-written) are typed too, so the schema check finds no table missing. `pnpm schema:check` compares
this file's tables, columns, nullability and enums with the live database (see `docs/schema-checks.md`). `pnpm db:types` writes the CLI's generated types to
`database.generated.ts` for comparing against these hand-written ones.

`database.types.ts` also has `label_scans` (id-only inserts) and `products.image_credit` and the four-argument `set_tea_links` (a null image keeps the photo).

The types include `shop_locations` and the `ShopKind` union, and `tea_price_history`.

The types also cover the café-drinks schema: `cities`, `cafes` and `drinks` (suggestion-only inserts), the `drink_ratings` and `cafe_ratings` views (both with `taster_disclosed_count`), the `my_cafes`, `my_drinks`, `admin_cafes` and `admin_drinks` views (the only way to read `added_by` and `review_note`), `drink_reviews`, `review_cafe`, `review_drink`, `merge_cafe`, `merge_drink`, `update_cafe` and `update_drink` (admin edits taking a `fields` JSON of the editable columns) and `set_trusted_taster`, the new `profiles` columns (`is_trusted_taster`, `instagram_handle`, `bio`, also on `public_profiles`), `notifications.drink_id` and `cafe_id` with the two new kinds, and the new `reviews` insert and update columns (`drink_id`, `instagram_url`, `disclosure`, `tea_strength`, `roast`). The `reviews` and `latest_reviews` `Row` types carry them too, with `product_id` nullable (`latest_reviews` adds `by_trusted_taster`); `product_reviews` returns only the tea columns (`DrinkReviewColumn` names the rest). `approve_cafe_with_drinks` and the `latte | straight | float | other` drink styles come from `20261113000000_admin_seeding.sql`.

`missing-table.ts` has `isMissingTable(error)` for the Postgres and PostgREST codes (`42P01`, `PGRST205`) a reader of a not-yet-applied table gets, so it can return nothing instead of throwing.

`database.types.ts` has `cafe_photos` (`20270101000000_cafe_photos.sql`).

## Contents

- `client.ts`
- `clients.test.ts`
- `database.types.ts`
- `env.test.ts`
- `env.ts`
- `middleware.ts`
- `missing-table.test.ts`
- `missing-table.ts`
- `select-in.test.ts`
- `select-in.ts`
- `server.ts`

## Parent

[integrations](../README.md)
