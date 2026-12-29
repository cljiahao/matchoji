# top

## Purpose

The drink top-lists index (`page.tsx`): for the chosen city (`?city=`, else the cookie, else Singapore, with a city switch), the top 20 hojicha and matcha drinks across all styles (the ranking home previews, anchored `#top-<base>`), then a preview of each style list that has a qualifying drink; or a short note that lists appear once a drink has a taster review or three community reviews, plus an "At home" link to `/top/teas`, which redirects to Explore. A city with no ranked drink is `noindex`. `[slug]/` is one drink list (an unknown tea-looking slug is a 308 to `teas/<slug>`); `teas/` redirects the retired tea lists.

The empty state offers "Log a drink".

`[slug]/` pages through its list, 20 drinks a page with `?page=`, so the "See all N" on the index matches the list; a page past the last is a 404. The index counts come from the `drink_ranks` view, so the migration `20261112000000_cafe_read_perf.sql` must be applied before the deploy. A list's style never says iced: temperature is how a drink is served, so old `-iced-latte` addresses redirect to the latte list.

## Contents

- `[slug]/`
- `teas/`
- `page.tsx`

## Parent

[(public)](../README.md)
