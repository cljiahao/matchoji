# journal

## Purpose

The `/journal` page, titled "My drinks": three tabs kept in the URL (`?tab=want-to-try|rated|teas`, anything else opens Want to try). Each reads only what it shows:

- Want to try: saved café drinks from both cities, newest first.
- Rated: the person's café drink ratings by month, with Edit and Delete.
- Teas: tea stats, year links (`year/<year>`), taste profile, tea tastings by month and saved teas.

Stats, the year recap and the taste profile count teas only. A signed-out visitor gets one line and sign-in, which returns to the same tab. The signed-in user comes from the server Supabase client's `getUser()`. The page and its `loading.tsx` sit in the `(list)` group so the skeleton never wraps `year/`, whose redirect and `notFound()` need a real status.

## Contents

- `(list)/`
- `year/`

## Parent

[(public)](../README.md)
