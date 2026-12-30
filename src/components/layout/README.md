# layout

## Purpose

The app shell: navbar, footer, and the theme/query/sign-in-prompt providers every page
renders inside. Navbar and footer share the `max-w-site` column so their edges line up with
the pages. From `md` the navbar has Drinks, Cafés and Teas, search (the field from `lg`, an icon
below it), "Rate a drink", `NotificationBell` when signed in and `AuthStatus` (sign-in button or
user menu). Teas stays marked on tea pages, Learn, Regions and Tea shops. Below `md`,
`MobileTabBar` is a fixed bottom bar with Home, Drinks, Rate, Cafés and My drinks. The rating
dialog (`LogDialog`: a café drink or a tea; a signed-out visitor can pick a café and drink before
signing in) belongs to `LogDialogHost`, which `SiteShell` mounts so a page refresh cannot close it,
beside `ResumeLog`, which reopens it after sign-in. The footer has four groups (Matchoji and its
line, Find a drink, Make it at home, About, where "Suggest a café" opens the add-café step) over a
row with the copyright, "Photo removal requests" and, from `sm`, the theme control. There is no
Sell link. `Providers` wraps the app in `SessionProvider`,
so every component shares one sign-in session.

The footer's `ThemeToggle` is Light, Dark and System radios over next-themes. Light is the default (`enableSystem` is on, `defaultTheme` stays `light`), so the site only goes dark when a visitor picks it; nothing is checked until after hydration so server and client markup match.

`SiteShell` is the page frame the `(public)` layout and the root not-found page share: a "Skip to content" link (first focusable element, visible on focus), the navbar, `main#main-content`, the footer and the tab bar.

The fine print also has "Is one of these photos yours? Ask us to take it down.", a link (new tab) to a prefilled GitHub issue for photo removal requests.

Navbar, footer and tab-bar controls keep a 44px minimum touch target, including the "Rate a drink" button. The nav links, rating button and tab bar switch at `md` (768px), the wordmark is `shrink-0` so it never runs into the first link, and the search pill waits for `lg` so the row fits at every width. The tab bar's active badge uses the `brand-foreground` token so it stays legible in dark mode.

`Providers` also turns Zod's JIT off (`z.config({ jitless: true })`): Zod's probe for `new Function` is reported as a CSP violation on every page under a policy with no `'unsafe-eval'`. `providers.test.tsx` holds that.

On phones, search sits behind the header's search icon, labelled "Search".

## Contents

- `index.ts`
- `mobile-tab-bar.test.tsx`
- `mobile-tab-bar.tsx`
- `navbar.test.tsx`
- `navbar.tsx`
- `providers.test.tsx`
- `providers.tsx`
- `site-footer.test.tsx`
- `site-footer.tsx`
- `site-shell.test.tsx`
- `site-shell.tsx`
- `theme-provider.tsx`
- `theme-toggle.test.tsx`
- `theme-toggle.tsx`

## Parent

[components](../README.md)
