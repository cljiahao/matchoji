# log-dialog

## Purpose

`LogDialog`, the app-wide way to log (navbar, mobile tab bar, home, Explore and the journal), titled "Log a drink" like its button. It opens straight on the café drink steps (`DrinkLogFlow`, `cafes`), with a secondary option for a tea brewed at home (`LogTastingFlow`, `reviews`), both loaded with `next/dynamic` on first use. `initial` starts elsewhere: `{ kind: 'drink', drink }` rates that drink, `{ kind: 'drink', cafe }` lists that café's drinks, `{ kind: 'tea', prep }` opens the tea flow with a recipe's brew settings. Logging needs an account, so a signed-out visitor gets the sign-in dialog instead, and the return path carries what they were logging.

`ResumeLog`, mounted once in the app shell, reads that path after sign-in and opens one dialog; the other `LogDialog`s never read the URL.

It is not re-exported from the widgets `index.ts`: importing it there would pull the `cafes` and `reviews` features into every page that uses `BackLink`. Import it from `@/components/widgets/log-dialog`. `LogTastingDialog` (`reviews`) still serves the recipe button's tea-only path.

`AddCafeCta` is the empty-list call to action: signed in it opens the dialog on the add-café form (`initial: { kind: 'drink', addCafe: true }`), signed out it shows "Sign in to add a café".

## Contents

- `add-cafe-cta.test.tsx`
- `add-cafe-cta.tsx`
- `index.ts`
- `log-dialog.test.tsx`
- `log-dialog.tsx`
- `resume-log.test.tsx`
- `resume-log.tsx`

## Parent

[widgets](../README.md)
