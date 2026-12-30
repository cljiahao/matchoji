# regions

## Purpose

`/regions`: every tea region with its prefecture, how many matcha and hojicha teas come from
it, its matcha and hojicha supply levels, and its scarcity note when one is recorded. Regions
with the most teas come first, or the scarcest first with `?sort=scarce`; each card links to
Explore filtered to that region. Rendered per request, since counts are live, from `listRegionSummaries`. The intro links down to
`#supply` (`supply-section.tsx`): the official harvest figures behind the levels, with national tiles, a card per prefecture, a full table and the sources, from `getSupplyOverview`. The old `/regions/supply` redirects to that section (`next.config.ts`). The tea section links sit above the heading.

The page is streamed, so a browser can give up on `#supply` before the section is in the
document. `AnchoredSection` (`anchored-section.tsx`) scrolls to it once it has mounted, without
animation, only while the page is still at the top. It stays out on back, and on a reload of a page that had
already shown the section (noted in `sessionStorage`), where the browser restores the reader's place. On any other reload it waits for `load`, since the
browser puts back the old position (the top) just after it.

Known limit: the note is kept per tab, so after an earlier visit to `/regions` in the same tab, a
reload of `/regions#supply` made before the figures arrive leaves the page at the top.

Titled "Tea regions". Its `loading.tsx` skeleton is announced as a busy `status`.

The sort pills keep a 44px minimum height on phones.

A region card hides its prefecture line when the name already ends with it, and prefixes the supply line with "Supply:".

A map of the regions (`TeaMap`, pins from `regionPins`) sits above the cards: each pin shows the region's tea count, coloured by the larger category, and links to Explore for it; the cards stay below as the keyboard and screen-reader equivalent. A legend line explains the colours. No map shows when no region has coordinates.

The page imports `TeaMap` from its own folder, not the widgets barrel, so Leaflet's CSS loads here and on `/shops` only; the title has its own description.

## Contents

- `anchored-section.test.tsx`
- `anchored-section.tsx`
- `loading.tsx`
- `page.test.tsx`
- `page.tsx`
- `supply-section.tsx`

## Parent

[(public)](../README.md)
