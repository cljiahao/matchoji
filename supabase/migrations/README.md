# migrations

## Purpose

Versioned SQL migrations, applied in filename (timestamp) order. `audit_log` (from
`20261023000000_audit_log.sql`) is filled by triggers on every app table, meeting
`docs/CONSTITUTION.md`'s "all mutations write to an audit log"; a new table needs its own
`audit_row_change` trigger. `20261023100000_region_supply.sql` adds each region's
`matcha_supply` and `hojicha_supply` (scarce, tight or plentiful; null when unsourced), which
the scarcity sorts rank by. `20261023200000_tea_production_stats.sql` holds official tea
figures per prefecture and year (`cultivated_ha`, `aracha_t`, `tencha_t`), each tagged with
its `source` (`maff` or `zencharen`) and `source_ref`; everyone can read it, nobody can write
it through the API, and writes are audited. `20261024000000_stock_reports.sql` adds `products.shop_url`
(https only) and `stock_reports`: everyone reads, signed-in users insert their own, nobody
edits or deletes, and a trigger refuses a second report on the same tea from the same person
within 10 minutes. `20261024100000_marketplace_vendors_listings.sql` opens the Phase 3
`vendors` and `listings` tables: users apply for themselves (pending only) and can edit their
shop's details but not its status (column-level grants), approval is an admin's SQL update
that also sets `profiles.role`, approved shops and their listings are public, and only
approved vendors can add or change listings (price above zero, stock not negative, https buy
link). `orders` stays dormant. `20261024200000_tea_review_queue.sql`
adds `products.status` (existing teas approved, new ones pending), `added_by` and
`reviewed_at`: signed-in users can only add pending teas credited to themselves, approval is
an admin's SQL update, and a rejected tea is visible only to whoever added it.
`20261025000000_integrity_hardening.sql` is M0 of the 2026-10-24 roadmap: `public_profiles`
read-only; profiles editable only in `display_name` (1–40 characters) with defaults that never
use the email; `latest_reviews` and a `product_ratings` that count each person's latest tasting;
writes allowed only on catalogue teas (or a taster's own pending one); a pending tea cannot
carry a photo or shop link; review photos must be the author's own upload; length and date
checks; one entry per tea name and brand; rejected teas readable to people who tasted or saved
them; and `product_id` indexes. `20261025000001_storage_limits.sql` caps review photos at 5 MB
of image types and stops anyone listing the bucket (PGlite skips Storage migrations).
`20261025100000_admin_review.sql` adds `profiles.is_admin` (set by hand) and the admin
functions `review_tea`, `set_tea_links`, `merge_tea` and `review_vendor`, each checking the
flag, plus `reapply_as_vendor` for a rejected shop; reasons go in `review_note` and a merged
duplicate records `merged_into`. Admins can read every tea and shop.
`20261025100001_product_images_storage.sql` creates the `product-images` bucket, writable by
admins only. `20261025200000_catalogue_discovery.sql` adds `catalogue_teas` (approved teas
with region, rating, a weighted score, top and scarcity ranks), `pg_trgm` indexes on tea name
and brand, and `search_teas` (approved teas plus the caller's pending ones, typo-tolerant). `20261026000000_tea_taste_profiles.sql` adds `tea_taste_profiles`: each
tea's averaged sliders and note mentions from `latest_reviews`, the match score's input.
`20261026100000_account_and_review_edits.sql` lets authors edit (tasting fields only) and
delete their tastings, keeps a deleted account's ratings with `user_id` set null (each counting
as its own taster in `latest_reviews`), adds `delete_my_account()` (removes the account and
scrubs the person from the audit trail), and caps each person at 60 tastings and 20 suggested
teas a day. `20261027000000_social_profiles_follows.sql` adds `profiles.is_public` (exposed by
`public_profiles`), `blocks` (private to the blocker), `follows` (public; you follow for
yourself, never someone who blocked you or whom you blocked; blocking ends follows both ways)
and `following_feed()`. `20261027100000_social_reactions.sql` adds `review_likes` and
`review_comments` (for yourself, never across a block; a comment's author or the review's author
can delete it; 100 comments a day), `notifications` (written only by triggers on follows, likes,
comments and admin decisions; readers can only mark theirs read), and `content_reports` with
the admin-only `resolve_report()`, which removes or keeps the content and tells every reporter
why. `20261028000000_editions_and_stash.sql` adds `reviews.harvest_year` and `flush` (editable by
the author; `latest_reviews` recreated to carry them), the `edition_ratings` view with a
`top_harvest` flag (best edition with 3+ ratings), and the want-to-try stash
(`owned_quantity`, `opened_on`, owner-editable). `20261028100000_health_check.sql` adds
`health()`, a no-op anyone may call, which `/api/health` uses to prove the database answers.

`20261029000000_security_hardening.sql` closes the 2026-10-26 security sweep: the server stamps
`created_at` on API inserts (backdating no longer slips the daily limits), likes and follows get
daily limits, review photos must be a file in the author's folder on this project's storage, a
private taster's reviews are readable only by them and admins (tea pages get them through
`product_reviews()` without author or photo; scores read every row through the unexposed
`internal.latest_reviews`), follows between private people are hidden, `is_blocked_between`
answers only for pairs including the caller and reaction policies use `can_react_to` /
`is_review_author` instead of `review_author`, account deletion also scrubs follow, block,
report, notification and photo ids from the audit trail, suggested teas and shop applications
cannot carry admin-only fields, and `handle_new_user` uses an empty `search_path`.
`20261030000000_tea_prices.sql` adds a tea's reference price (`products.price_sgd`, `pack_grams`,
both or neither, set only through the admin `set_tea_price()`; suggested teas arrive unpriced), the
`tea_prices` view (price per gram and a budget / mid / premium band by thirds among approved teas
of the category, once at least 3 are priced), and the same columns appended to `catalogue_teas`.
`20261031000000_lesson_progress.sql` records which Learn lessons each person finished (course and
lesson slugs; only the slugs are client-writable, the learner and time are the server's), private to
the learner, audited, 200 a day at most, and gone with the account.

`20261101000000_tea_image_credit.sql` adds `products.image_credit` (1–120 characters, admin-only: suggested teas cannot carry one) and replaces `set_tea_links` with a four-argument version where a null image keeps the photo and an empty one clears it and its credit.

`20261102000000_label_scans.sql` adds `label_scans`, one row per label photo read, only to cap scans at 20 a day per person (the shared `limit_daily_inserts` trigger); people insert just the id, read their own rows, and writes are audited. The photo is never stored.

`20261103000000_shop_locations.sql` adds `shop_locations` (maker store, stockist or café with address, coordinates and a required https `source_url`; public read, admin-only writes, audit trigger), seeded with Ippodo's Kyoto main store and Shin-Marunouchi store, each read from Ippodo's own store page. Coordinates are OpenStreetMap's for the same building, so approximate to it. Apply it by hand in the SQL editor; until then `/shops` shows no shops.
`20261104100000_tea_price_history.sql` adds `tea_price_history` (a tea's recorded prices: price, pack size, SGD currency, time; public read, no client writes, audited), filled by the `record_tea_price()` trigger on `products` whenever a priced tea is inserted or its price or pack size changes, and backfills one row per priced tea.
`20261110000000_cafes_and_drinks.sql` is slice S1 of the café-drinks repositioning (`docs/superpowers/specs/2026-11-10-cafe-drinks-repositioning-design.md`), additive only. It adds `cities` (Singapore in SGD and Johor Bahru in MYR, read-only) and `cafes` and `drinks`, each with a generated, never-updated slug, a pending, approved or rejected status, `added_by`, a `review_note` and `merged_into` for forwarding links; a drink takes its currency from its café's city, and a signed-in user can have at most 10 pending cafés and 20 pending drinks. People suggest cafés and drinks as pending only (no photo on a drink), and see their own pending rows. `profiles` gains `is_trusted_taster` (set only by the admin function `set_trusted_taster`, which also makes the profile public; a taster cannot go private), `instagram_handle` and `bio`, and `public_profiles` shows them. `reviews.product_id` becomes nullable beside a new `drink_id` (exactly one of the two), with `instagram_url`, `disclosure`, `tea_strength`, `roast` and `by_trusted_taster`; the flag is stamped at insert from the author's profile, only trusted tasters can set a link or disclosure, and a taster's drink review needs an Instagram post link. `latest_reviews` keys on the tea or the drink, `product_ratings`, `tea_taste_profiles` and `edition_ratings` count teas only, and the new `drink_ratings` and `cafe_ratings` keep taster and community scores apart and count only approved drinks at approved cafés. `notifications` can point at a drink or café (`cafe_reviewed`, `drink_reviewed`), `notify()` takes the two extra ids, and likes and comments carry `drink_id`. `drink_reviews()` lists a drink's reviews (private authors hidden), `review_cafe` and `review_drink` are admin approvals, and `merge_cafe` and `merge_drink` repoint reviews and forward the duplicate (`merge_cafe` refuses cafés in different cities and merges a clashing drink only into an approved one). `update_cafe` and `update_drink` let an admin edit details but not slug or status. A rejected café hides its drinks and their reviews, and a drink's reviews are readable only where the drink is (`can_view_drink`). No client can select `added_by`, `review_note` or `reviewed_at` from the tables, so queries must name columns; adders read them from `my_cafes` and `my_drinks`, admins from `admin_cafes` and `admin_drinks` (with the adder's name). An approved drink is open to new reviews only at an approved café. `cafe_ratings` counts each person once, `tea_product_id` on a suggestion must be an approved tea, and pending caps and slug numbering take advisory locks. `delete_my_account` also clears a taster review's Instagram link, disclosure and taster flag, and scrubs them, the handle and the bio from the audit log. Products never reference cafés or drinks. The owner applies it in the Supabase SQL editor.
`20261112000000_cafe_read_perf.sql` recreates `cafe_ratings` so every count is a latest review (the unit its average is over) rather than a person, and adds `drink_ranks` (one row per approved drink at an approved café with its city, base, style, whether it qualifies for a top list, and its rank score, so the top lists, the home rail and similar drinks are ranked and counted in SQL) and `taster_stats` (each public trusted taster's drink-review count and latest review). Both views are owner-rights aggregates like `drink_ratings`. It also adds an index on `reviews` under the `latest_reviews` key. Apply it by hand before or with the deploy: until then the top lists and rail read empty and `/tasters` errors. Safe to rerun.

`20261113000000_admin_seeding.sql` adds `approve_cafe_with_drinks`, makes rejecting a café reject its waiting drinks, rebuilds a waiting café or drink's slug on rename, lets a waiting café's city change, and turns `iced_latte` drinks into iced lattes. Safe to rerun; apply it before deploying, and re-apply it after any rerun of `20261111000000_sweep_hardening.sql`, which redefines functions it replaces.

`20261230000000_drink_wishlist.sql` adds `drink_wishlist` (saved café drinks, own rows only, listed drinks only), removes a saved row when its drink is rated without ever failing the rating, carries saved rows through a drink merge, and appends `area` and the drink-list order columns to `drink_ranks`. Safe to rerun; apply it before merging code that reads the new table or columns. Once applied, `20261112000000` can no longer be rerun.

`20270101000000_cafe_photos.sql` adds `cafe_photos`, one main photo and credit per café (readable wherever the café is, admin-only writes, audited). The file sits in `product-images` under `cafes/<id>/`. Safe to rerun; until it is applied the site shows no café photos.

## Contents

- `20260914071129_phase1_schema.sql`
- `20260914071152_phase1_storage.sql`
- `20261014000000_phase1_public_profiles_and_regions.sql`
- `20261021000000_tasting_journal.sql`
- `20261023000000_audit_log.sql`
- `20261023100000_region_supply.sql`
- `20261023200000_tea_production_stats.sql`
- `20261024000000_stock_reports.sql`
- `20261024100000_marketplace_vendors_listings.sql`
- `20261024200000_tea_review_queue.sql`
- `20261025000000_integrity_hardening.sql`
- `20261025000001_storage_limits.sql`
- `20261025100000_admin_review.sql`
- `20261025100001_product_images_storage.sql`
- `20261025200000_catalogue_discovery.sql`
- `20261026000000_tea_taste_profiles.sql`
- `20261026100000_account_and_review_edits.sql`
- `20261027000000_social_profiles_follows.sql`
- `20261027100000_social_reactions.sql`
- `20261028000000_editions_and_stash.sql`
- `20261028100000_health_check.sql`
- `20261029000000_security_hardening.sql`
- `20261030000000_tea_prices.sql`
- `20261031000000_lesson_progress.sql`
- `20261101000000_tea_image_credit.sql`
- `20261103000000_shop_locations.sql`
- `20261104000000_catalogue_expansion.sql`
- `20261104100000_tea_price_history.sql`
- `20261110000000_cafes_and_drinks.sql`
- `20261111000000_sweep_hardening.sql`
- `20261112000000_cafe_read_perf.sql`
- `20261230000000_drink_wishlist.sql`
- `20270101000000_cafe_photos.sql`

## Parent

[supabase](../README.md)
