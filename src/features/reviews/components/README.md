# components

## Purpose

The rating UI. `RateThisTea` is Vivino's one-tap rating: signed out, a star opens the
sign-in dialog; signed in, it opens `RateProductForm` in a dialog with that star set.
`LogTastingDialog` (find or add a product, then rate it) also asks for sign-in first; a
tea added there awaits review before it joins Explore, and the dialog says so; a duplicate of
an existing tea is named as such. `CommunityReviews` hides "Add your rating" when the page says
the viewer cannot rate the tea. The
form adds `FlavorNotePicker`, `TasteProfileInput` and the collapsed `PrepFields` (a 16px panel, like the other tiles); star and
taste inputs follow the radiogroup keyboard pattern via `lib/roving-radio`. `FlushSelect` (in `form-selects`) is the flush picker; dose, water and temperature use `UnitInput` so units sit inside the field. The new-product step has a "Back to search" button.

The product page shows `ProductInsights` ("What does it taste like?": `TasteStructure`
sliders between two poles, `FlavorFamilies` cards, the typical prep) and
`CommunityReviews` (review cards, the score with `RatingDistribution`, and "Add your
rating"). The review list pages 10 at a time and long notes collapse behind "Read more".
Component tests run the real hooks against a fake browser Supabase client
(`test/support/fake-browser-client.ts`).

`RatingDistribution` reads each row to screen readers as one phrase ("5 stars: 3 ratings").

`EditionList` ("Harvests") shows a tea's ratings per harvest with a "Top rated harvest" badge;
the rating form takes an optional harvest year and flush, and `ReviewItem` shows them.
`RateProductForm` also edits an existing rating (`review` prop): prefilled, "Save changes".
`LogTastingDialog` and `RateProductForm` take a recipe's `PrepPreset` (`prep` / `initialPrep`) to
fill in its method, dose, water and temperature.

`ReviewItem` links each reviewer's name to their profile and renders an optional `footer`;
`ReviewList` and `CommunityReviews` pass `footers` keyed by review id (elements, so a server
page can supply another feature's client controls).

`EditionList` badges a harvest "Top rated harvest" and, above `POPULAR_HARVEST_RATINGS` (30)
ratings, "Popular".

Star inputs have 44px touch targets, and review photos load lazily. Empty stars, hover borders and slider tracks use theme tokens, so they hold up in dark mode.

`LogTastingDialog`'s search step shows `label-scan`'s "Scan label" button when the server has scanning on: a catalogue match goes straight to the rating step, anything else opens the add-a-tea step pre-filled, and nothing is submitted until the person confirms.

The default `LogTastingDialog` trigger button keeps a 44px minimum height.

`CommunityReviews` shows its "Add your rating" card only once a tea has reviews, since the product hero already carries "Rate it".

`LogTastingDialog` is the trigger, the open state and the sign-in gate; the form itself is `log-tasting-flow.tsx`, loaded with `next/dynamic` when the dialog first opens, so no page carries it (or its regions query) until someone rates a tea. Its tests warm that chunk up front.

`DisclosureBadge` labels an invited, gifted or paid review ("Invited", "Gifted", "Paid partnership") and renders nothing for none; `InstagramPostLink` links out to a taster's post (new tab, `noopener noreferrer`) and renders nothing unless the URL is `https://www.instagram.com/...`. `ReviewItem` shows a "Trusted taster" chip, the badge and the link for drink reviews, and every other surface that lists a drink review reuses the first two.

`lazy-log-tasting-flow.tsx` holds the `next/dynamic` wrapper for `LogTastingFlow` (exported through `index.ts` with `FlavorNotePicker`), so the app-wide `LogDialog` widget can load the tea flow without importing the form eagerly; `LogTastingDialog` imports it from there.

A photo that cannot be read or is over 20 MB shows `PhotoError`'s own message and keeps the
form as typed.

`RateProductForm` tells the person when an edit changed no row (the rating may have been removed).

"Show more reviews", the tea form and rating-flow buttons and "Add as new product" are at least 44px tall.

## Contents

- `community-reviews.tsx`
- `disclosure-badge.test.tsx`
- `disclosure-badge.tsx`
- `edition-list.test.tsx`
- `edition-list.tsx`
- `flavor-families.tsx`
- `flavor-note-picker.tsx`
- `form-selects.tsx`
- `index.ts`
- `instagram-post-link.test.tsx`
- `instagram-post-link.tsx`
- `lazy-log-tasting-flow.tsx`
- `log-tasting-dialog.test.tsx`
- `log-tasting-dialog.tsx`
- `log-tasting-flow.tsx`
- `prep-fields.tsx`
- `prep-summary.tsx`
- `product-insights.test.tsx`
- `product-insights.tsx`
- `product-search-combobox.test.tsx`
- `product-search-combobox.tsx`
- `rate-product-form.test.tsx`
- `rate-product-form.tsx`
- `rate-this-tea.test.tsx`
- `rate-this-tea.tsx`
- `rating-distribution.test.tsx`
- `rating-distribution.tsx`
- `review-display.test.tsx`
- `review-item.tsx`
- `review-list.tsx`
- `star-rating-input.test.tsx`
- `star-rating-input.tsx`
- `taste-profile-input.tsx`
- `taste-structure.tsx`
- `tasting-inputs.test.tsx`

## Parent

[reviews](../README.md)
