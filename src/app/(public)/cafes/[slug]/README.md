# [slug]

## Purpose

One café, top to bottom: name, area and address; Directions, Instagram and website links; the taster and community scores when there are any (else one line, "No ratings here yet."); the latest trusted-taster verdict (by tasting date) in a `VerdictCard`, with a "Trusted tasters" link to `/tasters` beside the heading; "Rate a drink here"; its other drinks, those with a taster or community score first and by name within each group, under "More drinks here" (or "Drinks" with no verdict), left out when the verdict's drink is the only one; "More verdicts"; and the map when it has coordinates. "No drinks listed here yet." is only for a café with no drinks. A merged café permanently redirects to the one that absorbed it; a rejected, unknown or malformed slug is `notFound()`. `generateMetadata` and the page share one read through `cache`. `[drink]/` holds the drink pages. A pending café shows the "Awaiting review" notice in place of the score, and the rate button only to whoever added it. The café's JSON-LD carries its menu (`hasMenu`, with a price `offers` where a drink has one) and an `image` only from a real photo: the café's, else a drink's. A café photo shows with its credit under the links, beside the name from `md`.

## Contents

- `[drink]/`
- `opengraph-image.tsx`
- `page.test.tsx`
- `page.tsx`

## Parent

[cafes](../README.md)
