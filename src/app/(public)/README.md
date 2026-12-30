# (public)

## Purpose

The public route group, all readable without signing in: the home page (`(home)/page.tsx`: the café-first hero with `CitySwitch`, then sections that each hide when empty: latest taster reviews, the city's top hojicha and matcha drinks, cafés by area, who you follow, and always "Brew it at home"), Explore (`explore/`: the filtered list, filters in
the URL as `?q=&category=&region=&grade=&rating=&sort=`), the regions page (`regions/`:
every region with its tea counts, each linking to Explore, and, further down the same page, the
official harvest figures), `learn/` (recipes and guides), product pages, the journal and `sell/` (vendor applications and listings), `account/` (your name, data and account deletion) and `admin/` (the review queue, admins
only).
Every page sets its own title. `not-found.tsx` answers an unknown or hidden tea (and any
`notFound()` here) inside the shell. `error.tsx` catches a failed read inside the layout, so the navbar stays and the visitor
can retry or browse the cafés. Every page reads Supabase directly; there is no mock fallback. Skeletons live in `(home)/loading.tsx` and the list routes only, never above a page that redirects or calls `notFound()`: a streamed response has already sent its 200.

The layout renders its pages inside `SiteShell`, whose `main` is the skip link's target.

The "Rate a drink" buttons on the home page, Explore and My drinks open `LogDialog`, which asks whether it was a café drink or a tea.

`cafes/` holds the café list, café pages and drink pages (see its README).

`drinks/` is the Drinks page: every café drink by city, tea, style and area (see its README).

`top/` only redirects retired list addresses to `drinks/` and Explore.

The "No drinks rated yet" panel shows only when there are no taster reviews, ranked drinks, listed cafés or feed. Home reads `?city=` through `resolveCity`, else the city cookie, else Singapore.

`search/` finds cafés, drinks and teas by name (`noindex`).

`tasters/` lists the trusted tasters (one quiet line when there are none) and `about/how-we-rate/` explains the taster and community scores and the disclosure labels in plain words.

`error.tsx` takes `retry`, which re-fetches and re-renders the route (like `src/app/error.tsx` and `global-error.tsx`), and, with `not-found.tsx`, points to cafés, Drinks and Explore before teas.

The route error page's "Try again" and "Browse cafés" buttons are 44px tall.

## Contents

- `about/`
- `account/`
- `admin/`
- `cafes/`
- `drinks/`
- `error.tsx`
- `explore/`
- `(home)/`
- `journal/`
- `layout.tsx`
- `learn/`
- `not-found.tsx`
- `products/`
- `regions/`
- `search/`
- `sell/`
- `tasters/`
- `top/`
- `u/`

## Connectivity

Home links into `cafes/`, `drinks/` and `explore/`; every page shares
`layout.tsx`'s navbar/footer shell, whose providers include the sign-in prompt that any
write opens for signed-out visitors.

## Parent

[app](../README.md)
