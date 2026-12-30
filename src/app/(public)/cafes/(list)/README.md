# (list)

## Purpose

A route group with no URL segment: the café list page and its skeleton. It keeps `loading.tsx` off `[slug]/`, whose merged-café redirect and `notFound()` need a real 308 or 404 rather than a streamed 200.

`generateMetadata` gives each city's list a self-referencing canonical `/cafes?city=<city>` (filters fold into it) and marks it `noindex` while the city has no café. `AddCafeCta` ("Add a café" when signed in, "Sign in to add a café" when not) is offered with and without cafés. Filters show only when the city has cafés and only when choosing one would leave some café out (or the URL already set it), a polite live region announces the result count, a filter that matches nothing offers "Clear filters" (keeping the city), and the map shows only when a café has coordinates. An unrated café card shows no score text.

## Contents

- `loading.tsx`
- `page.test.tsx`
- `page.tsx`

## Parent

[cafes](../README.md)
