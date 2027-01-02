---
name: Matchoji
description: 'Find a hojicha or matcha worth the trip: café drinks in Singapore and Johor Bahru, rated drink by drink.'
colors:
  matcha-green: '#2f5233'
  on-matcha-green: '#ffffff'
  matcha-jade: '#577549'
  hojicha-amber: '#8f6224'
  on-category: '#ffffff'
  ink: '#101010'
  page-white: '#ffffff'
  shelf-tile: '#f4f3f0'
  muted-ink: '#6b6862'
  hairline: '#e6e4df'
  field-edge: '#858585'
  focus-ring: 'oklch(0.35 0 0)'
  empty-star: '#d4d4d4'
  dark-page: '#101010'
  dark-matcha-green: '#86b48a'
  dark-matcha-jade: '#9bc088'
  dark-hojicha-amber: '#e0b070'
  dark-field-edge: '#7a7a7a'
  destructive: 'oklch(0.577 0.245 27.325)'
  tin-matcha-body-1: '#5c7a4f'
  tin-matcha-shade-1: '#4d6942'
  tin-matcha-lid-1: '#3d5634'
  tin-matcha-body-2: '#6f8c58'
  tin-matcha-shade-2: '#5e7a4b'
  tin-matcha-lid-2: '#2f4a2a'
  tin-matcha-body-3: '#4a6741'
  tin-matcha-shade-3: '#3e5837'
  tin-hojicha-body-1: '#8f6224'
  tin-hojicha-shade-1: '#7a531d'
  tin-hojicha-lid-1: '#5f4015'
  tin-hojicha-body-2: '#a3712f'
  tin-hojicha-shade-2: '#8c6127'
  tin-hojicha-lid-2: '#4a3110'
  tin-hojicha-body-3: '#74501d'
  tin-hojicha-shade-3: '#634418'
  tin-label-1: '#f5f1e6'
  tin-label-2: '#f2efe7'
  tin-label-3: '#faf6ec'
  flavor-green: '#6f8f4e'
  flavor-savoury: '#3f6b5c'
  flavor-sweet: '#b98a45'
  flavor-floral: '#a77897'
  flavor-bitter: '#6b6a45'
  flavor-roast: '#8a5a2b'
  flavor-nutty: '#7a6448'
typography:
  display:
    fontFamily: 'Figtree, sans-serif'
    fontSize: '3.75rem'
    fontWeight: 700
    lineHeight: 1
    letterSpacing: '-0.025em'
  headline:
    fontFamily: 'Figtree, sans-serif'
    fontSize: '3rem'
    fontWeight: 700
    lineHeight: 1
    letterSpacing: '-0.025em'
  section-title:
    fontFamily: 'Figtree, sans-serif'
    fontSize: '1.5rem'
    fontWeight: 700
    lineHeight: 1.333
    letterSpacing: '-0.025em'
  title:
    fontFamily: 'Figtree, sans-serif'
    fontSize: '1rem'
    fontWeight: 700
    lineHeight: 1.375
  body:
    fontFamily: 'Figtree, sans-serif'
    fontSize: '1rem'
    fontWeight: 400
    lineHeight: 1.5
  body-small:
    fontFamily: 'Figtree, sans-serif'
    fontSize: '0.875rem'
    fontWeight: 400
    lineHeight: 1.43
  label:
    fontFamily: 'Figtree, sans-serif'
    fontSize: '0.75rem'
    fontWeight: 600
    lineHeight: 1.33
  tab-label:
    fontFamily: 'Figtree, sans-serif'
    fontSize: '11px'
    fontWeight: 600
  score-lg:
    fontFamily: 'Figtree, sans-serif'
    fontSize: '3.75rem'
    fontWeight: 800
    lineHeight: 1
    letterSpacing: '-0.025em'
    fontFeature: '"tnum"'
  score-md:
    fontFamily: 'Figtree, sans-serif'
    fontSize: '1.875rem'
    fontWeight: 800
    lineHeight: 1
    letterSpacing: '-0.025em'
    fontFeature: '"tnum"'
  score-sm:
    fontFamily: 'Figtree, sans-serif'
    fontSize: '1.25rem'
    fontWeight: 800
    lineHeight: 1
    letterSpacing: '-0.025em'
    fontFeature: '"tnum"'
  wordmark:
    fontFamily: 'Figtree, sans-serif'
    fontSize: '1.25rem'
    fontWeight: 800
    letterSpacing: '-0.025em'
rounded:
  field: '10px'
  row: '12px'
  tile: '16px'
  panel: '24px'
  pill: '9999px'
spacing:
  gutter: '24px'
  shelf-gap-mobile: '16px'
  shelf-gap: '24px'
  card-pad: '20px'
  shelf-stack: '56px'
  section-stack: '64px'
  container: '1184px'
components:
  button-primary:
    backgroundColor: '{colors.matcha-green}'
    textColor: '{colors.on-matcha-green}'
    typography: '{typography.body-small}'
    rounded: '{rounded.pill}'
    padding: '8px 16px'
    height: '36px'
  button-primary-hover:
    backgroundColor: 'color-mix(in oklab, #2f5233 90%, transparent)'
  button-outline:
    backgroundColor: '{colors.page-white}'
    textColor: '{colors.ink}'
    rounded: '{rounded.pill}'
    padding: '8px 16px'
    height: '36px'
  button-outline-hover:
    backgroundColor: '#f5f5f5'
  button-icon-compact:
    backgroundColor: '{colors.page-white}'
    rounded: '{rounded.pill}'
    size: '32px'
  search-pill-lg:
    backgroundColor: '{colors.page-white}'
    textColor: '{colors.ink}'
    typography: '{typography.body}'
    rounded: '{rounded.pill}'
    padding: '0 20px 0 52px'
    height: '56px'
  search-pill:
    backgroundColor: '{colors.page-white}'
    typography: '{typography.body-small}'
    rounded: '{rounded.pill}'
    padding: '0 16px 0 40px'
    height: '40px'
  chip-category-matcha:
    backgroundColor: '{colors.matcha-jade}'
    textColor: '{colors.on-category}'
    typography: '{typography.label}'
    rounded: '{rounded.pill}'
    padding: '2px 10px'
  chip-category-hojicha:
    backgroundColor: '{colors.hojicha-amber}'
    textColor: '{colors.on-category}'
    typography: '{typography.label}'
    rounded: '{rounded.pill}'
    padding: '2px 10px'
  chip-meta:
    backgroundColor: '{colors.page-white}'
    textColor: '{colors.ink}'
    typography: '{typography.body-small}'
    rounded: '{rounded.pill}'
    padding: '2px 10px'
  chip-note:
    backgroundColor: '{colors.shelf-tile}'
    typography: '{typography.label}'
    rounded: '{rounded.pill}'
    padding: '2px 10px'
  product-tile:
    backgroundColor: '{colors.shelf-tile}'
    rounded: '{rounded.tile}'
  flavor-card:
    backgroundColor: '{colors.page-white}'
    rounded: '{rounded.tile}'
    padding: '12px 16px'
  review-card:
    backgroundColor: '{colors.page-white}'
    textColor: '{colors.ink}'
    rounded: '{rounded.tile}'
    padding: '{spacing.card-pad}'
  muted-panel:
    backgroundColor: '{colors.shelf-tile}'
    rounded: '{rounded.panel}'
    padding: '64px 24px'
  dialog:
    backgroundColor: '{colors.page-white}'
    rounded: '{rounded.panel}'
    padding: '32px'
  nav-bar:
    backgroundColor: 'rgba(255, 255, 255, 0.95)'
    height: '64px'
  mobile-tab-bar:
    backgroundColor: 'rgba(255, 255, 255, 0.95)'
    typography: '{typography.tab-label}'
---

# Design System: Matchoji

## Overview

**Creative North Star: "The Tea Shop Shelf"**

Matchoji plays Vivino's shop-shelf grammar straight, for tea. The page is plain white; every product sits on its own warm grey tile the way a tin sits on a shop shelf, and when no photograph exists a flat-drawn tin in the tea's own colours stands in for it. A filter rail sits on the left of the Teas page, and the product page opens on a category-tinted band carrying the tile, the name, a big score numeral and a one-tap star row. Café drinks read as hairline-bordered rows, and a trusted taster's verdict card leads home and the café page when there is one.

The world is product-led and numeral-led. Type is a single sans (Figtree) doing all the work through weight: 700 for headings and product names, 800 for the score numeral and wordmark. Colour has three jobs and keeps them separate: deep matcha green for actions, jade and amber for category data, and an earthy set of flavour-family colours for the flavour cards. Everything interactive is a pill. Surfaces are flat; depth comes from tile against white, not from shadow.

Density is relaxed and browsable: 24px gutters, generous stacks between sections. Motion is limited to two data animations (bars grow, taste markers slide) and small hover changes: a tile darkens, a rating star grows.

**Key Characteristics:**

- White page, warm grey shelf tiles (16px radius), flat-drawn tins when there is no photo.
- One sans, Figtree, weight as hierarchy; tabular 800 numerals for scores.
- Deep matcha green for actions only; jade and amber for category data only.
- Every button, chip, search field and avatar is a full pill or circle.
- Flat surfaces, hairline borders, no decorative shadow.

## Colors

A white shop with one deep green for actions, two category colours treated as data, and a small earthy palette reserved for flavour.

### Primary

- **Deep Matcha Green** (matcha-green): the action colour. Primary buttons ("Rate a drink"), the wordmark, "See all" and "Read more" links, the active mobile tab, the selected radio dot in the filter rail, and the Rate tab with its disc in the tab bar. Hover is the same green at 90% opacity.

### Secondary

- **Jade** (matcha-jade): the matcha category. Category chip fill, filled stars, taste-slider markers, rating-distribution bars, the matcha share of the category split bar on My drinks, the 15% tint of the home matcha tile and score pills, and the product and drink hero bands (8%).
- **Amber** (hojicha-amber): the hojicha category, in exactly the same roles as jade. Both carry white text at WCAG AA.

### Tertiary

- **Flavour family colours** (flavor-green, flavor-savoury, flavor-sweet, flavor-floral, flavor-bitter, flavor-roast, flavor-nutty): each flavour family's card header is a solid band in its own colour carrying a white line icon in a 20% white disc. These are flavour colours, not category colours, and never appear outside the flavour cards.
- **Tin tones** (tin-matcha-_, tin-hojicha-_, tin-label-*): the drawn tin's body, right-side shade, lid and ink, three variants per category plus three cream labels. A stable hash of the product id picks the variant, so neighbouring tins on a shelf differ while each product always draws the same tin. Matcha tones stay in the jade family, hojicha tones in the amber family.

### Neutral

- **Ink** (ink): all body text and headings.
- **Page White** (page-white): page, cards, dialogs, nav (at 95% with backdrop blur), meta chips on the hero band.
- **Shelf Tile** (shelf-tile): product tiles, the muted fill of empty-state panels, stats strips, the city switch track, the "Make it at home" strip, slider and bar tracks, and note chips.
- **Muted Ink** (muted-ink): brands above product names, rating counts, helper text, inactive nav links.
- **Hairline** (hairline): every 1px border: nav and tab-bar edges, search pill, flavour and review cards, review footers.
- **Field Edge** and **Focus Ring**: form-field strokes and the single 2px focus outline (offset 2px), set to clear 3:1.
- **Empty Star** (empty-star): unfilled stars in displays and the rate-it row.

### Named Rules

**The Three Jobs Rule.** Green acts, jade and amber classify, flavour colours describe flavour. A colour never borrows another's job: no green category data, no jade buttons, no flavour colours outside flavour cards.

**The Category Is Data Rule.** Every jade or amber use comes from one category style map, so a tea's chip, stars, slider marker, bars, tint and band always agree.

### Dark theme

Opt-in: Light is the default and the footer's Light / Dark / System control is the only way in, so nobody's site turns dark unasked. Dark uses the `.dark` token block in `globals.css`, and every colour in the UI comes from a token so nothing is hard-coded per theme.

- **Surfaces:** page and cards are ink (`#101010`); tiles `#202020`, muted fills `#262626`; hairlines are white at 10%.
- **Actions:** the deep green is too dark on black (2.15:1), so dark lifts it to `#86b48a` and flips the text on it to ink (8:1).
- **Category colours:** jade `#9bc088` and amber `#e0b070` clear 4.5:1 as text on page, tile and muted fills, and carry ink text on badges. They stay the same hue families, so The Category Is Data Rule holds.
- **Fields and focus:** field edge `#7a7a7a` and focus ring `#8c8c8c` clear 3:1 on page, tile and muted fills. Empty stars drop to `#525252`.
- **Drawn tin:** lifted with a 125% brightness filter and 90% saturation in dark so its mid-tone bodies stay readable on the dark tile.
- **Native controls:** `color-scheme: dark` so date pickers and scrollbars follow.

`globals.test.ts` measures these ratios, so a token change that breaks one fails the test.

## Typography

**Display Font:** Figtree (with sans-serif)
**Mono:** none loaded; `--font-mono` falls back to the system monospace stack and has no visible role.

**Character:** One friendly geometric sans, used the way a shop app uses it: large, tight-tracked bold headings and heavy tabular numerals, plain regular body.

### Hierarchy

- **Display** (700, 60px, line-height 1, -0.025em; 36px on phones): the home heading only, centred, balanced.
- **Headline** (700, 48px, -0.025em; 36px on phones): the product name on the hero band. Café, drink and taster names use 700 at 48px (36px on phones) too.
- **Section Title** (700, 24px, -0.025em): section titles on home and the café, drink and product pages ("What does it taste like?").
- **Title** (700, 16px, line-height 1.375): product names on shelf cards, clamped to two lines, underlined on hover. Drink rows and verdict cards use 18px.
- **Body** (400, 16px, 1.5): review text (capped at prose width, about 65ch) and intro lines (18px on home).
- **Body Small** (400–600, 14px): brands, rating lines, filter options, nav links (600), helper text.
- **Label** (600, 12px): category chips and note chips; 11px for mobile tab labels.
- **Score** (800, tabular, -0.025em, line-height 1): 60px on the product hero, 30px in stats, 20px small.

### Named Rules

**The Numeral Outranks The Stars Rule.** Wherever an average appears with stars, the numeral is larger and heavier (800, tabular) and sits first; stars fill fractionally so they always agree with it.

**The Weight Is Hierarchy Rule.** Hierarchy comes from size and weight in Figtree alone. No second display face, no uppercase tracked labels.

## Layout

A centred container (1184px max) with 24px side gutters on every surface.

**Home** (`/`) opens with a centred heading (48px top on phones, 80px from sm), one line under it and the city switch. A signed-in reader sees "What are you drinking next?" and no line. Sections follow, stacked 56px apart: the two tea tiles, "You want to try" (signed in, up to four saved drinks, each with "Rate it" and "Directions"), "Latest verdict", the hojicha and matcha latte lists (side by side from md, up to four each), "From people you follow", and a muted "Make it at home" strip linking to the Teas page. A section with nothing to show is left out. A latte list is titled "Top" only when every drink in it has one taster review or three community reviews.

**Product page:** a two-column hero inside its tinted band (tile column 18rem from sm, 22rem from lg; 48px gap), then sections stacked 64px apart (40px on phones). Taste sliders use a three-column grid (pole word, track, pole word) beside a 16rem caption from md. Flavour cards scroll sideways on phones (224px each) and become a three-column grid from sm. "Similar teas" is a shelf: one row that scrolls sideways with snap, bleeding to the screen edge through negative gutters, cards 160px wide on phones and 208px from sm, 16px/24px apart.

**Teas page** (`/explore`): a left filter rail beside product rows. Below lg the rail folds behind a "Filters" button.

Below 768px the header drops its nav links and "Rate a drink" button, and a fixed bottom tab bar (Home, Drinks, Rate, Cafés, My drinks) takes over, padded for the safe area. From 768px the header shows the links and the button, with the wordmark held at its full width. The header search field joins from 1024px; below that a search icon links to `/search`.

**Café page** (`/cafes/<slug>`): one column. A muted "Cafés · City" breadcrumb, the café name as a 36/48px bold h1, area and address in muted text, then Directions, Instagram and website links as underlined 14px links with 44px height. A café with a photo shows it here, 16:9, rounded 24px, with a muted "Photo: …" credit line below: under the links on phones, and to the right of the name from `md` (320px wide, 384px from `lg`). The score pair follows when the café is rated; with no rating and no verdict, one muted line says "No ratings here yet." Then "Latest verdict" (a verdict card and a "Trusted tasters" link), a "Rate a drink here" button, and the drinks as drink rows (two columns from sm, scored drinks first), titled "More drinks here" under a verdict and "Drinks" otherwise. The drink in the verdict is not repeated. "More verdicts" lists the rest, and a map (224px tall, 288px from sm) closes the page when the café has coordinates. A café with no drinks shows a muted panel "No drinks listed here yet."

**Drink page** (`/cafes/<slug>/<drink>`): opens on a band tinted by the drink's base (matcha or hojicha) holding the café link and area, the name as an h1, white pills for the base, style, serving and price, and an optional photo (rounded 24px, with a credit line). Below the band: the score pair or "Not yet rated", the action row, a "Tea used here" link when the drink names a catalogue tea, "Trusted tasters" and "Community" review lists, and "Similar drinks" (rows that name their café). Empty sections hide.

**Taster page** (`/u/<id>`; `/tasters` lists trusted tasters as bordered cards with the badge, a three-line bio clamp, Instagram link and a drinks-rated line with the latest drink): the name as an h1 with the Trusted taster badge and Instagram link beneath, then bio, joined date and counts, follow and block buttons for other viewers, the stats strip, "Drink reviews" (for a trusted taster, with a note that taster reviews are shown apart from community ratings, linking to How we rate), the taste profile and "Recent tea ratings". A private profile shows only the name, the joined date and a muted note that ratings still appear on tea pages; a trusted taster's badge and Instagram link stay.

**Score pair** (café and drink pages, and compact in rows and café cards): the taster score and the community score sit side by side as a tabular numeral with a label ("Taster score", "Community score"; "Taster", "Community" when compact) and a review count, and are never blended. A side with no reviews is left out. When neither has any, the full pair reads "Not yet rated" and the compact pair shows nothing. When some taster reviews are disclosed, a muted line under the taster count says "N paid/gifted"; the disclosed reviews still count in the score.

## Elevation & Depth

Flat by default. Depth is tonal: a warm grey tile on white, a 8% category tint behind the product and drink heroes, a 70% white tile inside that band. The only shadows are inherited from the UI primitives (a hairline shadow on outline buttons and fields, a large soft shadow under dialogs over a 50% black scrim) plus a small shadow under the selected city in the city switch and when the large search pill has focus. The nav and tab bar use 95% white with a small backdrop blur rather than a shadow.

### Shadow Vocabulary

- **Hairline lift** (`box-shadow: 0 1px 2px 0 rgb(0 0 0 / 0.05)`): outline buttons and form fields at rest.
- **Search focus** (`box-shadow: 0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)`): the 56px search pill on `/search` on focus.
- **Dialog** (`box-shadow: 0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)`): modal dialogs only.

### Named Rules

**The Tile Not Shadow Rule.** A product is lifted off the page by its grey tile, never by a drop shadow. Hover on a tile darkens it slightly (brightness 0.97).

## Shapes

Soft and rounded throughout. Product tiles, flavour cards, review cards, verdict cards, drink rows, tea tiles, tea photos and the prep panel are 16px (review photos 12px, the drink page photo 24px); empty-state panels, stats strips and all dialogs are 24px; filter rows are 12px. Every button (enforced globally), chip, search field, star hit area, avatar, slider track and marker is a full pill or circle. Borders are 1px hairlines; cards with a coloured header (flavour cards) clip it to their radius.

The drawn tin is the signature silhouette: a rounded body with a darker right-side shade, a wider lid, a narrow white highlight, a cream label between two thin ink rules, and either the brand initial (800 weight) or a leaf mark. A soft 8% ground shadow ellipse sits under it.

## Components

### Buttons

Pill-shaped and compact, like an app's.

- **Shape:** full pill (9999px), applied to every button globally.
- **Primary:** deep matcha green, white 14px 500-weight text, 36px tall, 16px side padding (12px with an icon). Wherever a button is a standalone tap target (header "Rate a drink", account and admin forms, My drinks empty states) it keeps a 44px minimum height through `min-h-11`; the drawn height is only for buttons inside a denser control.
- **Hover / Focus:** 90% green on hover; a 2px focus outline in the focus-ring grey, offset 2px.
- **Outline:** white with a hairline border and hairline shadow; hover fills neutral-100. Used for "Want to try", "Directions", "Share" and "Continue with Google" (48px, full width).
- **Scan label:** an outline button, full width and 44px tall, with a camera icon, at the top of the search step of the tea dialog (titled "Rate a tea"), reached through "I brewed a tea at home" under "Rate a drink", "Rate a tea" on My drinks, or a recipe. It reads "Reading label…" with a spinning loader while the photo is processed and is disabled then. Colours come from tokens only, so it holds in light and dark. It does not render at all until the server has label scanning switched on.
- **Compact save:** a 32px white circle named "Want to try" at the edge of a row or card; the bookmark fills when saved. Its hit area is 44px on drink rows, tea rows and cards.
- **Drink page action row:** three pills, 44px tall: "Want to try" (outline), "Directions" (outline) and "Rate it" (primary). They share one row from sm; on phones "Rate it" takes its own full-width row. A drink awaiting review has no "Want to try".

### Chips

- **Category:** solid jade or amber, white 12px 600, 2px by 10px, pill. Shown on the product hero, on drink rows and tea rows, and over photographed products; drawn tins already show category by colour.
- **Meta:** white pills on the hero bands for grade and region, or a drink's base, style, serving and price.
- **Note:** shelf-tile pills at 12px listing flavour notes in a review.
- **Score:** a 15% category-tint pill with a filled star and a bold tabular score, heading each review and verdict.

### Cards / Containers

- **Shelf card:** no container; a square 16px tile, then brand (muted 14px), name (title, 2-line clamp), a one-star rating line and the price when known. Hover darkens the tile and underlines the name.
- **Drink row:** hairline border, 16px radius, 20px padding, the whole card a link: the drink name (18px bold) with its category chip, a muted 14px line (café, area or city where the list needs them, then style, serving and price), and the compact score pair. A save button sits beside the link in the top-right corner, never inside it.
- **Café card:** hairline border, 16px radius, 20px padding, the whole card a link: the name (18px bold), a muted 14px line (area, city where the list spans cities, drink count) and the compact score pair. A café with a photo adds an 80px square (12px radius) at the right, lazy-loaded; below `lg` the score pair runs full width under the name and square.
- **Verdict card:** one trusted taster's review of one drink. Hairline border, 16px radius, 20px padding; the review photo if there is one (4:3, up to 288px tall), drink name, café name (left out on the café page), score pill with any disclosure label, notes clamped to three lines, the Instagram post link, then a hairline-topped footer with the taster's name, "Trusted taster" and the tasting date.
- **Tea tiles (home):** two side by side at every width, 16px/24px apart. A 16px-radius tile in the category's 15% tint with the tea name (24px, 36px from sm, bold) over its drink count in the chosen city. Each opens the Drinks page for that city and tea; hover darkens it.
- **Review card:** white, hairline border, 16px radius, 20px padding; score pill, text with "Read more", note chips, then a hairline-topped footer with a 24px initial avatar, name and date.
- **Flavour card:** hairline border, 16px radius, an 80px header band in the family colour with a 44px 20%-white disc holding a white icon, then the notes (600) and a muted mention count.
- **Muted panel:** shelf-tile fill, 24px radius, used for empty states, the home "Make it at home" strip, the tea stats strip on My drinks and the year-in-tea totals. The tea stats strip is a 2-column grid from 640px and 4 from 1024px; the maker, region, preparation and this-month stats join it only once 3 ratings back them up. The profile stats strip is the same panel at 3 columns, counts only. The year page (`/journal/year/<year>`) stacks totals, a two-column highlights list and the taste movement; the Share button (outline, 44px tall) is announced through a polite status line.

### Inputs / Fields

- **Search pill:** white, hairline border, pill; 56px with 16px text and a 20px icon on `/search`, 40px with 14px text in the header and on the Teas page (44px there on phones). Border moves to the field-edge colour on hover and the focus-ring colour on focus. It is a plain GET form.
- **Sort select:** a 192px pill trigger.
- **Dialog fields:** primitive fields with the field-edge stroke and the global focus outline.

### Navigation

- **Header:** sticky, 64px, 95% white with blur and a hairline bottom edge. Wordmark (logo plus 20px 800 green "Matchoji"), then Drinks, Cafés and Teas as 14px 600 links, muted until active (Teas stays active on tea pages, Learn, Regions and Tea shops). At the right: header search (hidden on the Teas page and `/search`), "Rate a drink", the notification bell and sign-in or the account menu (Your profile, My drinks, Account, Admin for admins, Sign out).
- **Mobile tab bar:** fixed, 95% white with blur and a hairline top edge; five tabs (Home, Drinks, Rate, Cafés, My drinks) with 20px icons over 11px 600 labels, green when active. Rate opens the rating dialog and is a green label under a 24px green disc with a white plus.
- **City switch:** a muted pill track holding Singapore and Johor Bahru, 44px each; the selected one is a white pill. On home, Drinks and Cafés.
- **Drinks page filters** (`/drinks`): under the city switch, three 44px pill selects for tea, style and area. A style or area is offered only when the city has such a drink. The choice lives in the URL. Ranked drinks carry a number beside their row; results are paged, and no match shows "No drinks match these filters." with "Clear filters".
- **Teas section links:** an underlined tab row (Teas, Learn, Regions, Tea shops) at the top of those four pages, 44px tall, the current one marked by a 2px ink underline.
- **My drinks tabs** (`/journal`): the same underlined tabs for Want to try, Rated and Teas, with the tab in the URL. Signed out, the page shows one line and "Sign in".
- **Filter rail** (Teas page): radio-dot links (18px circle, active a 5px green ring), with 10px category swatches beside Matcha and Hojicha.
- **Footer:** page white with a hairline top edge. The green wordmark and tagline beside three link groups (Find a drink, Make it at home, About) in 14px 600, then a hairline-topped row with copyright, "Photo removal requests" and the theme control. Two columns on phones, four from sm.

### Taste Sliders

Each attribute runs between two plain pole words. A 8px shelf-tile track holds a pill marker 22% of the track wide, in the category fill, placed at the crowd average. On first show the marker slides from the low end (600ms, cubic-bezier(0.16, 1, 0.3, 1)) and stays visible throughout.

### Rating Distribution

Five rows (5 to 1 stars) with an 8px track and a category-filled bar that grows from zero (200ms, same easing). Both motions are off under reduced motion.

### Rate It Row

Five 32px outline stars in the empty-star colour that fill in the category colour up to the hovered or focused star and scale 110% on hover. One tap opens the rating dialog (24px radius) with that star set; signed out, the tap opens the sign-in dialog instead.

### Maps

OpenStreetMap tiles through Leaflet on `/regions`, `/shops`, `/cafes` and café pages, in a 16px-rounded, hairline-bordered container 320px tall on phones and 448px from `sm` (288px and 384px on `/cafes`, 224px and 288px on a café page). Pins are pills: matcha or hojicha fill for the larger category, brand green for an even split, a shop or a café, white 2px edge, 32px tall inside a 44px hit area, label in white or black per the token's `-foreground`. A pin holds only its count so neighbouring pins never overlap; a 12px `--destructive` dot with a `--background` edge marks scarce supply, and the supply text lives in the tooltip and the accessible name. Zoom and popup-close controls are 44px on `--background`, popups use `--popover`, attribution sits on a translucent `--background`. In dark mode only the tile layer is dimmed (`brightness(0.72) contrast(1.05) saturate(0.85)`), never inverted. A list of the same items always follows the map as its accessible equivalent. Region pins carry no farm locations, by design.

### Share Image & App Icon

Share images are 1200×630 PNGs drawn with `next/og` from this file's tokens and Figtree 400/700/800 (committed as TTF under `src/features/share/fonts/`; no runtime font fetch). Six layouts: the **site card** is matcha-green with the logo tile, a 128px 800 "Matchoji" wordmark and the tagline in white; the **tea card** is white with a 480px shelf-tile panel on the left holding the photo or the drawn tin, and on the right a category chip (jade or amber, white text), the name (84/64/48px 800 by length), the maker in muted ink, the score numeral (88px 800), five stars in the category colour with the count, and the wordmark ("Not yet rated" replaces the score and stars when there are no ratings); the **profile card** is shelf-tile with "Taster on Matchoji", the name, drinks and teas rated, and a trusted taster's bio and handle. Private profiles never get a profile card: they share the site card. The **drink card** is white with a 480px panel holding the photo or the category colour, and on the right the category chip, drink name, café, score with its stars and any disclosure count; the **café card** is shelf-tile with "Café on Matchoji", the name, area and city, drink count and taster score; with a café photo, the photo fills a 480px panel on the left and the name drops to 72/56/44px by length, cut with an ellipsis past 56 characters. The **year card** is matcha-green with white text: "<name>'s year in tea", the year at 148px 800, then the ratings and teas totals (52px 800), the matcha/hojicha counts with the busiest month, the top-rated tea and the wordmark. It carries counts and tea names only, never a note, and a private or thin year falls back to the site card.

App icons are the logo (`public/image_assets/logo.svg`): 192 and 512 on the cream tile with its 16px-of-64 rounding, a 512 maskable with the cream ground full-bleed and the mark inside the centre 60%, a 180 Apple touch icon and a 32 favicon. The manifest uses page-white as background and matcha-green as theme colour; the browser bar follows the page (white, or `dark-page` in the dark theme).

### Goes Well With

A tea page section: an h2 and up to four soft-grey (`bg-muted/40`) rounded cards, two columns from `sm`, each a semibold sweet, a muted one-line note and a 44px "Source: Ippodo, …" brand-colour link to the tea house's page. Hidden when no sourced rule fits.

### Offline Screen

The `/offline` page is a bare centred `main` outside the site shell (its navbar needs the network): an h1 "You're offline", a muted sentence and a pill "Try again" button, all token colours.

### Drawn Tin

Stands in for any product photo on tiles and on the My drinks Teas tab. See Shapes for its anatomy and Colors for its tones.

### Price Trend

Under the Price row on a tea page, a 120×36 sparkline of price per gram (the existing `Sparkline`, `text-foreground/70`, end dot) sits beside one line of `text-muted-foreground` text: "Up 12% since Mar 2026", "Down 10% since Mar 2026" or "No change since Mar 2026". The text carries the claim, never the line's colour or slope, and the SVG's label repeats it for screen readers; each point has a native tooltip ("Mar 2026: S$0.80/g"). It appears only from two recorded prices and compares price per gram, so a new pack size at the same rate reads as no change. In the admin Prices form, "Recent prices" is a small muted list of the last five, newest first.

### Discovery Badges and Lists

"Great value" is a brand-tint pill (`bg-brand/10`, `text-brand`, 12px semibold) beside the match badge on rows and under the rating on a tea page; the claim is in the text, never colour alone. Value score is plain and explainable: within a category (matcha and hojicha apart), among teas with at least 5 ratings and a price, rating percentile minus price-per-gram percentile. "Great value" needs a score of 0.25 or more and a rating in the category's top half, in a category with at least 5 such teas.

Tea-page highlights are the same pill shape in a wrapping row (up to three): "Top 10% of hojicha on Matchoji", "Highest rated from Uji", "Most rated ceremonial matcha". Each is computed, needs the tea to have 5 ratings and its comparison group 5 teas with 3 ratings each, and is omitted otherwise. "Similar teas" reuses the shelf (up to 8 same-category teas by grade, region, then taste). The Teas page's "Top rated" sort is a Bayesian average, `(v·R + 5·C) / (v + 5)`, so one rating cannot top it. Every one of these hides itself rather than showing a thin claim.

## Do's and Don'ts

### Do:

- **Do** put every product on a 16px shelf-tile tile, and draw its tin when there is no photo.
- **Do** use deep matcha green only for actions and the wordmark.
- **Do** pull jade and amber from the category style map for every chip, star, marker, bar, tint and band.
- **Do** lead any rating with the 800-weight tabular numeral, with fractional stars beside it.
- **Do** make every button, chip and search field a full pill.
- **Do** separate surfaces with tile tone and 1px hairlines rather than shadows.
- **Do** keep authored motion to the bar-grow and marker-slide data animations and small hover lifts, and switch them off under reduced motion.

### Don't:

- **Don't** use jade, amber or the flavour colours for buttons or links.
- **Don't** use flavour-family colours anywhere outside the flavour cards.
- **Don't** add drop shadows to product tiles or cards.
- **Don't** introduce a second display face, uppercase tracked labels or kickers above headings.
- **Don't** show invented scores: an unrated tea shows "Not yet rated" (an Explore row adds an en dash numeral from 640px), an unrated drink row shows no score, and a latte list is titled "Top" only when every drink in it is ranked.
- **Don't** square off buttons or chips with small radii.
