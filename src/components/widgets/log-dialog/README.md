# log-dialog

## Purpose

`LogDialog`, the app-wide way to rate (navbar, mobile tab bar, home, Explore and the journal), titled "Rate a drink". It opens straight on the café drink steps (`DrinkLogFlow`, `cafes`), with a secondary option for a tea brewed at home (`LogTastingFlow`, `reviews`), both loaded with `next/dynamic` on first use. `initial` starts elsewhere: `{ kind: 'drink', drink }` rates that drink, `{ kind: 'drink', cafe }` lists that café's drinks, `{ kind: 'tea', prep }` opens the tea flow with a recipe's brew settings. A signed-out visitor can pick a café and drink, and is asked to sign in before rating or adding, or before a home tea; where nothing is left to pick (a drink, a tea or a new café) the sign-in dialog comes at once. The return path carries what they chose.

`LogDialogHost`, mounted around the app shell, owns the one dialog that every `LogDialog` button opens, so a page refresh after saving cannot remove it along with the button; focus returns to the button, or to `main` when it is gone. A `LogDialog` or `ResumeLog` rendered outside the shell brings a host of its own.

`ResumeLog`, mounted once in the shell, reads that path after sign-in and opens the dialog; `LogDialog` buttons never read the URL.

It is not re-exported from the widgets `index.ts`: importing it there would pull the `cafes` and `reviews` features into every page that uses `BackLink`. Import it from `@/components/widgets/log-dialog`. `LogTastingDialog` (`reviews`) still serves the recipe button's tea-only path.

`AddCafeCta` is the empty-list call to action: signed in it opens the dialog on the add-café form (`initial: { kind: 'drink', addCafe: true }`), signed out it shows "Sign in to add a café".

The footer's "Suggest a café" is a `LogDialog` with `{ kind: 'drink', addCafe: true }`; a signed-out visitor is asked to sign in to add a café.

## Contents

- `add-cafe-cta.test.tsx`
- `add-cafe-cta.tsx`
- `index.ts`
- `log-dialog-host.test.tsx`
- `log-dialog-host.tsx`
- `log-dialog.test.tsx`
- `log-dialog.tsx`
- `resume-log.test.tsx`
- `resume-log.tsx`

## Parent

[widgets](../README.md)
