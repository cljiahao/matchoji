# search

## Purpose

`/search?q=`: finds cafés and drinks by name in every city, then teas, each result linked. Only approved, unmerged cafés and drinks show, each read is bounded, and the query is validated with Zod and cut to 80 characters. A query with no letter or number reads nothing. With no match the page asks the reader to rate the drink so it gets listed, offers "Rate a drink" and links to cafés and teas. Always `noindex`.

## Contents

- `page.test.tsx`
- `page.tsx`

## Parent

[(public)](../README.md)
