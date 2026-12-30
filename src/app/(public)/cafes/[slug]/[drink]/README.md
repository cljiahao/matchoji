# [drink]

## Purpose

One drink: café link, base, style, serving and price, then the taster score and community score side by side (or one "Not yet rated"), then "Want to try" (approved drinks only), "Directions" to the café and "Rate it", then "Tea used here" linking to the tea page when set, the trusted-taster reviews, then the community reviews, then similar drinks in the same city. The three are 44px pills; on phones "Rate it" takes its own full-width row. "Rate it" opens the rating form (signed-out visitors are asked to sign in first). Directions is the same link as on the café page: coordinates, else the café's name and address, else name, area and city. On a pending drink an "Awaiting review" notice replaces the scores and no structured data is emitted; only whoever added it gets the rating button. The drink's photo shows under the title with its credit and the alt text "drink at café" (a plain `<img>`, since remote image hosts are not configured for `next/image`). A merged drink redirects to its final survivor and a rejected drink to its café, permanently, and a merge loop is `notFound()`; an unknown or malformed slug is `notFound()`. Taster reviews never mix into the community list.

## Contents

- `opengraph-image.tsx`
- `page.test.tsx`
- `page.tsx`

## Parent

[[slug]](../README.md)
