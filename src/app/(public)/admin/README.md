# admin

## Purpose

`/admin`, the review queue. It 404s for visitors and for anyone whose profile is not flagged
`is_admin` (set once by hand in SQL), and is excluded from search engines; only admins see its "Admin" title. Rendered per
request.

It opens on cafés and drinks waiting for review, with forms to edit approved ones. Further tabs hold teas, tasters, reports, tea photo, tea price and tea shops; the active tab is kept in the URL hash. Seller applications show only while `MARKETPLACE_ENABLED` is on. The account menu links here for admins, with the number of cafés and drinks waiting.

## Contents

- `page.test.tsx`
- `page.tsx`

## Parent

[(public)](../README.md)
