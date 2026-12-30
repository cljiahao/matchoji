# drinks

## Purpose

The Drinks page (`/drinks`): every café drink in one city, one row each with its café, area, price and scores, and a save button beside the row. Filters for tea, style and area live in the query with `city` and `page`, so a filtered list can be shared; the city follows `?city=`, then the cookie, then Singapore, and unusable values are ignored. A style or area with no drinks in the city (for the chosen tea) is not offered. Changing city keeps tea and style and drops area and page.

Qualifying drinks come first and are the only ones numbered, continuing across pages. An unrated row says nothing about scores. 20 drinks a page with Previous and Next; a page past the last links back to it and is `noindex`. It does not redirect, because a `loading.tsx` sits above it and the status would be 200. No match shows "Clear filters"; a city with no drinks offers "Rate a drink".

The canonical address keeps city and tea only, and a combination with no drinks is `noindex`. Saved drinks belong to `journal`, so the page passes its button into the `cafes` row.

## Contents

- `loading.tsx`
- `page.test.tsx`
- `page.tsx`

## Parent

[(public)](../README.md)
