# Matchoji: café guide redesign (design)

Date: 2026-12-30. Status: approved 2026-12-30.
Once approved, a builder adds it to the repo as `docs/superpowers/specs/2026-12-30-cafe-guide-redesign-design.md` through a PR.

It builds on `docs/superpowers/specs/2026-11-10-cafe-drinks-repositioning-design.md`. The data model, trust rules and admin tools there still hold. This document replaces its §6.2 page list for home, `/top` and `/tasters`, and all of §6.3 (navigation).

Each decision is marked **Owner** (chosen by the owner) or **Proposed** (my call; approving this document accepts it).

## 1. Intent

Matchoji helps people in Singapore and Johor Bahru choose one hojicha or matcha drink worth the trip. (Owner)

- **Who:** people deciding where to go for a hojicha or matcha. (Owner)
- **Why they come back:** new verdicts from the owner's foodcnl account, and their own list of drinks to try. (Owner)
- **Teas:** the packaged teas, lessons and regions stay on the site, below the café drinks. (Owner)

Today the site does this badly. Two of the four menu entries, Top and Tasters, lead to empty pages. Home's main content is a row of area buttons with one café each. A café page repeats "Not yet rated" on every drink and puts a taster's verdict below the drinks list.

State on 2026-12-30: 19 cafés and 40 drinks are live (Singapore 10 and 28, Johor Bahru 9 and 12). There are no ratings, no trusted taster reviews, no café photos and no coordinates. Every page must work in that state.

## 2. Goals

1. Home is useful with no ratings, and gets better by itself as verdicts arrive.
2. Someone arriving from a foodcnl post sees that verdict without scrolling past a drinks list.
3. A visitor can go from home to a suitable drink page in two taps.
4. No menu entry leads to an empty page.
5. A signed-in person can save a drink to try and find it again.
6. Rating a drink takes stars, one line and Save. Everything else is optional, apart from the taster fields.

## 3. Non-goals

- No shop, checkout, vendor tools or affiliate links. `MARKETPLACE_ENABLED` stays `false`. AI label scanning and Sentry stay off.
- No new cities, no food other than drinks, no native app.
- No Instagram import or embeds. Posts are linked by URL.
- No likes or comments on drink reviews, and no café photo upload (see §9).
- No visual rebrand. Colours, type, pills and tiles in `DESIGN.md` stay.

## 4. Anti-goals

- Invented or placeholder ratings, verdicts, cafés or counts reaching the site. The "4.x" figures in the mockups were placeholders only.
- Calling an unrated list "Top" or "Best".
- Hiding that a review was gifted, paid or invited. The label shows wherever a verdict shows, including home.
- Breaking a link that has already been posted.

## 5. Constraints

- `AGENTS.md` and `docs/CONSTITUTION.md` apply: Zod at boundaries, feature modules with public `index.ts` imports, audit log on mutations, tests, `pnpm check`, changelog and README gates.
- Taster and community scores stay separate and are never blended.
- The owner applies migrations by hand in the Supabase SQL editor, before the code that needs them is deployed. There is exactly one migration here (§8).
- Builders have no local Supabase and may not read `.env*`. Signed-in screens are proved with tests, then checked by the owner after deploy.
- `PRODUCT.md` and `DESIGN.md` need the owner's separate OK before any edit. `AGENTS.md`, `CLAUDE.md` and the constitution are not touched.

## 6. Approaches considered

**Which side leads.** (1) Café guide leads, teas second. (2) Café guide only. (3) Tea shop leads. The owner picked 1. Selling needs a registered business, payments and stock; hiding the teas wastes finished work.

**Landing page.** (A) Pick a drink. (B) Latest verdict first. (C) Café list. The owner picked A. B is almost empty until drinks are rated, and C hides that drinks are judged one by one. A still shows the latest verdict once one exists.

**Menu.** (1) Separate Drinks and Cafés. (2) One Find page with a switch. The owner picked 1. It answers "what should I drink?" and "what is good at this café?" with one page each.

## 7. Design

### 7.1 Navigation (menu links: Owner; the rest: Proposed)

| Place              | Content                                                                                                 |
| ------------------ | ------------------------------------------------------------------------------------------------------- |
| Header, from 768px | Matchoji, Drinks, Cafés, Teas, search, "Rate a drink", notifications when signed in, Sign in or account |
| Header, phone      | Matchoji, search icon, notifications when signed in, Sign in or account                                 |
| Phone bottom bar   | Home, Drinks, Rate, Cafés, My drinks                                                                    |
| Account menu       | Your profile, My drinks, Account, Admin (admins only), Sign out                                         |

Search behaves as it does today and opens `/search`. The tablet range that has no header search field today gets the search icon.

Footer, four groups:

- **Matchoji:** the line "Find a hojicha or matcha worth the trip."
- **Find a drink:** Drinks, Cafés, Singapore, Johor Bahru. The two cities link to Drinks with that city set.
- **Make it at home:** Teas, Learn, Regions, Tea shops.
- **About:** How we rate, Suggest a café (opens the add-café step), foodcnl on Instagram.

Below them: copyright, "Photo removal requests" (the existing GitHub link), and the theme control on the same row from `sm`.

### 7.2 Page plan (Proposed; the owner has seen it but not approved it)

| Page                                                                           | Route                                    | Plan                                                                                                                                                                                                                            |
| ------------------------------------------------------------------------------ | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Home                                                                           | `/`                                      | Rebuilt, §7.3                                                                                                                                                                                                                   |
| Drinks                                                                         | `/drinks`                                | New, §7.4                                                                                                                                                                                                                       |
| Top                                                                            | `/top`, `/top/[slug]`                    | Removed. Drink lists redirect permanently to `/drinks` with the matching city, base and style. The retired `…-iced-latte` links go to the latte style. Old tea-list links such as `/top/matcha` go to `/explore`, not to Drinks |
| Cafés                                                                          | `/cafes`                                 | Stays. Cards stop repeating "Not yet rated"                                                                                                                                                                                     |
| Café, drink                                                                    | `/cafes/[slug]`, `/cafes/[slug]/[drink]` | Reordered, §7.5 and §7.6                                                                                                                                                                                                        |
| Tasters                                                                        | `/tasters`                               | Page stays, leaves the menu. Linked from How we rate and from verdicts, only when at least one trusted taster exists                                                                                                            |
| Teas                                                                           | `/explore`                               | Same URL. Heading becomes "Teas"                                                                                                                                                                                                |
| Learn, Regions, Tea shops                                                      | `/learn`, `/regions`, `/shops`           | Same URLs. These and `/explore` share one row of section links: Teas, Learn, Regions, Tea shops                                                                                                                                 |
| Top teas                                                                       | `/top/teas`, `/top/teas/[slug]`          | Removed. Permanent redirect to `/explore`, with the matching category filter where the list maps to one                                                                                                                         |
| Tea supply                                                                     | `/regions/supply`                        | Its content becomes a section of `/regions`. Permanent redirect to `/regions`                                                                                                                                                   |
| My drinks                                                                      | `/journal`                               | Same URL, new name and layout, §7.8. Year pages keep their URLs                                                                                                                                                                 |
| Search, profiles, how we rate, account, admin, tea pages, `/c/[slug]`, offline | unchanged routes                         | Stay                                                                                                                                                                                                                            |
| Sell                                                                           | `/sell`                                  | Stays hidden                                                                                                                                                                                                                    |

The "At home" menu goes away. Teas in the header leads to `/explore`; on phones the way in is the strip on home, the footer and the Teas tab in My drinks.

### 7.3 Home (layout: Owner; details: Proposed)

Signed out, top to bottom:

1. H1 "Find a hojicha or matcha worth the trip", one line under it: "Drinks at real cafés in Singapore and JB, judged one by one." Then the city switch, which keeps today's `?city=` and cookie behaviour.
2. Two large tiles, Hojicha and Matcha, each with its real drink count in the chosen city. Each opens `/drinks` with that city and base. They use the category colours as category data, not as buttons, so the three-jobs colour rule holds.
3. **Latest verdict:** the trusted taster review in the chosen city with the latest tasting date (the later entry wins a tie), so entering an old foodcnl post does not make it the latest. It shows the review photo if there is one, drink, café, stars, the first lines of the notes, any disclosure label, the taster's name and "See the post". Hidden when the city has none; it never borrows from the other city.
4. **Two lists,** hojicha lattes and matcha lattes, up to four each, side by side on wide screens. A list with no drinks is hidden. Each ends with a link to all drinks of that base.
5. **Make it at home:** one strip with the real tea count, linking to Teas.

Signed in, the H1 becomes "What are you drinking next?", the line under it goes, and **You want to try** appears between the tiles and the latest verdict. It shows up to four saved drinks in the chosen city, newest first, each with "Rate it" and "Directions", and is hidden when empty. "From people you follow" stays, below the two lists, hidden when empty as today.

List order and titles:

- A drink "qualifies" under today's rule: one taster review, or three community reviews.
- Qualifying drinks come first, in today's ranking order. The rest follow: drinks with a price first, then by name.
- On home, a list takes at most one non-qualifying drink per café, so one café cannot fill it.
- The title is "Hojicha lattes" until every drink shown qualifies. Then it is "Top hojicha lattes".

"Cafés by area", the "Brew it at home" buttons and the current "No drinks rated yet" panel go. If a city has no drinks at all, show one line and "Rate a drink".

### 7.4 Drinks page (Proposed)

- Filters: city, tea (all, hojicha, matcha), style, area. They live in the URL, so a filtered list can be shared. Unknown values are ignored.
- A style or area with no drinks in the current city is not offered.
- Order as in §7.3, without the one-per-café limit. Only qualifying drinks get a rank number.
- Each row shows drink, café and area, price if known, and score if rated. An unrated row shows no score text. Signed-in people can save from the row.
- Pages of 20, using the existing pagination approach.
- The canonical URL keeps city and tea only. The sitemap lists those combinations that have drinks.
- No match: "No drinks match these filters" and a link that clears them.

### 7.5 Café page (order: Owner; details: Proposed)

1. Name, area and address, then Directions, Instagram and website.
2. The score pair, when there is a score.
3. **Verdict:** the taster review here with the latest tasting date, in the same card as home, linking to its drink. If there are more, "More verdicts" lists them lower on the page.
4. "Rate a drink here".
5. **Drinks,** titled "More drinks here" when a verdict is shown above, otherwise "Drinks". Scored drinks first. A drink already shown in the verdict card is not repeated.
6. The map, when there are coordinates.

With no ratings at all, one quiet line says "No ratings here yet." It is not repeated on the rows.

### 7.6 Drink page (actions: Owner; details: Proposed)

- The coloured band keeps café link, name, tea, style, serving and price.
- Directly under it: the score pair or a single "Not yet rated", then Want to try, Directions (to the café) and Rate it.
- Then taster reviews, community reviews, "Tea used here" and similar drinks, as today.

### 7.7 Rating a drink and adding a café (steps: Owner; details: Proposed)

Rating steps: choose café, choose drink, rate, saved.

- Signed-out people choose the café and drink first. Sign-in is asked before the rating step, and the chosen café and drink survive it. This uses the existing log intent in the URL.
- The rating step shows stars, one line of notes and a photo. "Add taste details" opens date, flavour notes and the scales. The date defaults to today as it does now.
- Trusted tasters always see the tasting date, the post link and the gifted, paid or invited question. The last two stay required, and none of the three sits behind the expander.
- The saved step offers "See the drink", "Share" (the device share sheet, or copy link where there is none) and "Rate another here".
- "I brewed a tea at home" stays as a link on the first step and opens the existing tea form unchanged.
- Editing an existing rating keeps today's behaviour with the new layout.

Adding a café:

- When the café search finds nothing, "Add this café" carries the typed name over. Adding requires sign-in first.
- The form shows name and city. "Add area, address or links" opens the rest.
- It continues to the drink form, then to rating. The last step says the café is waiting for approval and that the person will get a notification here, which already exists.
- The pending limits, approval rules and admin queue do not change.

### 7.8 My drinks (Proposed)

`/journal`, titled "My drinks", with three tabs: **Want to try** (saved drinks, both cities), **Rated** (drinks the person has rated) and **Teas** (saved teas, tea tastings, tea stats, taste profile and year links). It opens on Want to try. The tab is in the URL. Signed out, it explains the page in one line and offers sign-in.

### 7.9 Search (Proposed)

"hojicha", "houjicha" and "hōjicha" find the same results in the site search, the café and drink pickers and the tea search. Names are displayed exactly as the café or maker spells them.

### 7.10 Wording (Proposed)

"Log a drink" becomes "Rate a drink" everywhere a person sees it. "Your journal" becomes "My drinks". The site tagline used in page titles and share images becomes "Find a hojicha or matcha worth the trip".

## 8. Data change

One migration, additive:

- **`drink_wishlist`**: `user_id` (to `profiles`), `drink_id` (to `drinks`), `created_at`; primary key on both ids; both cascade on delete.
- Owners can read, add and remove only their own rows. Only approved, un-merged drinks can be added. The existing audit trigger applies.
- Merging a duplicate drink moves its saved rows to the surviving drink without creating duplicates.
- The account export includes saved drinks.
- When a person rates a saved drink, it leaves Want to try and appears under Rated. They can save it again for another visit, and a drink they rated earlier can be saved too.
- **`drink_ranks`** gains the columns that the area filter and the §7.3 order need. Today it has no area or price, and it gives a score to drinks with only one or two community ratings, which §7.3 treats as not yet qualifying. Columns are only appended, and similar drinks keep today's order.

The owner applies this migration before any slice that reads the new table or columns is merged, which includes home and Drinks. The code's missing-table fallback does not cover a missing column.

## 9. Leftovers from the earlier plan (Proposed)

| Item                                         | Decision                                                                                                                                                |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Slice D: journal and profile for drinks      | Included. My drinks covers the journal. Profiles already show drink reviews                                                                             |
| Slice D: likes and comments on drink reviews | Dropped for now. There are no reviews to react to yet                                                                                                   |
| Slice E: tea pages and polish                | Included only as the shared Teas section links, the "Teas" heading and the redirects. Other tea page polish is dropped                                  |
| Café photo upload                            | Dropped for now. Verdict photos come with the review                                                                                                    |
| "hojicha" and "houjicha" search              | Included, §7.9                                                                                                                                          |
| `DESIGN.md` says header search opens Explore | Fixed in the documentation slice, only with the owner's OK. The same slice updates the navigation and page descriptions in `DESIGN.md` and `PRODUCT.md` |

## 10. Left to the builder

- Component names and file layout within the module rules. Saved drinks belong to `journal`; `cafes` rows and pages take the save button as a slot, so `cafes` does not import `journal`.
- How the area filter and the spelling match are implemented.
- Exact spacing and small copy, within `DESIGN.md`.
- Whether the saved-drink removal after rating is done in the database or in the app, as long as it cannot fail the rating.

## 11. What the owner needs to do

1. Rate drinks with a trusted taster account, with the post link. Without this, no verdict appears anywhere.
2. Apply the one migration before the first slice that needs it is merged. That includes home and Drinks, not only saving.
3. After deploy, check the signed-in screens: sign-in during rating, saving a drink, My drinks, adding a café.

## 12. Success

- With no ratings, home shows real drinks in both cities and has no empty sections.
- After the owner publishes one verdict in Singapore, it appears on home, the café page and the drink page with no further work.
- Every old `/top`, `/top/teas` and `/regions/supply` link lands on a working page, including the older tea-list and iced-latte links. The browser smoke tests cover them.
- From home, a hojicha latte's drink page is two taps away on a phone.
- CI is green, and each changed screen is checked at phone and desktop size in light and dark.
