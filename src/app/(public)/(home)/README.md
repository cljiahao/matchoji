# (home)

## Purpose

A route group with no URL segment: the home page and its skeleton. It exists so `loading.tsx` wraps only the home page. A `loading.tsx` higher up would stream every page below it with a 200 before it could redirect or call `notFound()`.

The home page has its own `generateMetadata`: title, description and a canonical `/?city=<city>` for the resolved city (query, else cookie, else Singapore).

Hojicha and matcha drinks are ranked separately across all styles, a list with no ranked drink hides, and "More <base> drinks" opens `/top`, which redirects to `/drinks`. Cafés with no area have no page of their own, so the last chip is "All of <city>", counting and opening the whole city. `log-drink-button.tsx` is the "Log a drink" prompt shared by home, Tasters and Search.

`LogDrinkButton`, the "Rate a drink" prompt, is shared with the Tasters and Search pages.

## Contents

- `loading.tsx`
- `log-drink-button.tsx`
- `page.test.tsx`
- `page.tsx`

## Parent

[(public)](../README.md)
