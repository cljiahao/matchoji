# e2e

## Purpose

Read-only Playwright smoke tests of the live site, run with `pnpm e2e` against
`E2E_BASE_URL` (production, https://matchoji.vercel.app, by default; Vercel previews are
login-gated). They cover the home's tea tiles (or empty-city line) and "Make it at home" strip, header search landing on `/search`, a tea page (name, rating,
similar teas, `Product` JSON-LD), `/regions` and `/shops` ("Tea shops": map container and list), `/cafes` (with its city switch), an unknown `/c/<slug>` (a 308 to the café page, which answers a real 404), `/tasters`, `/about/how-we-rate`, `/drinks`, the `/top` redirects (the index, a drink list, an iced-latte list, an old tea list and a junk slug), the retired `/top/teas` and `/regions/supply` 308s, the supply figures on `/regions`, landing on them from `/regions/supply` and `/regions#supply` (also when they arrive after the page has loaded), on a reload made before they arrived (the first load is answered with an empty page, so nothing has scrolled or been noted), after one cut off before them, and after a plain `/regions` page (those tests block the service worker, which would otherwise answer some navigations past `page.route`) (each clear of the sticky header), the tea section links,
the header or tab-bar menu, the footer's city links and "Suggest a café", the Drinks link on a missing café's page,
"Rate a drink" opening on the café search for a signed-out visitor and asking them to sign in for a home tea, the theme toggle going dark, and
`robots.txt` / `sitemap.xml`. None needs data: the search, tea page, regions, shops, cafés and tasters steps pass on an
empty database by accepting the page's empty-state message, so the suite also holds against a fresh local `pnpm dev`
(`E2E_BASE_URL=http://localhost:3000`). They never sign in and never write data. `fixtures.ts` makes every
test also fail on a console error, an uncaught page error or a `securitypolicyviolation`, so the
nonce and `strict-dynamic` policy stays honest; a test that expects one (the 404 console line of a deliberate
not-found) lists it with `test.use({ allowedProblems: [...] })`, and everything else still fails. Desktop and mobile (Pixel 7) projects both run; the
header search test is desktop only. Vitest ignores this folder.

## Contents

- `fixtures.ts`
- `smoke.spec.ts`

## Parent

[Matchoji](../README.md)
