# components

## Purpose

Sign-in/sign-out UI for the `auth` feature. `auth-components.test.tsx` covers these and
`useSession` in jsdom.

`SignInDialog` is the "Join Matchoji" moment (Continue with Google); `SignInButton` opens
it through the sign-in prompt and takes an `outline` variant, a label and an optional return path. `UserMenu` holds
only account actions. Tests run the real hooks against a fake browser Supabase client.

`UserMenu` links to Your profile, My drinks and Account, and to Sell on Matchoji only while `MARKETPLACE_ENABLED` is on, above Sign out. For admins it also links to Admin with the number of cafés and drinks waiting, read each time the menu opens; anyone else sees nothing.

The account menu trigger has a 44px touch target.

`SignInButton` keeps a 44px minimum height at every width.

`AuthStatus` shows a skeleton the size of the Sign in button while the session loads, so the navbar does not shift when it resolves.

## Contents

- `auth-components.test.tsx`
- `auth-status.tsx`
- `index.ts`
- `sign-in-button.tsx`
- `sign-in-dialog.tsx`
- `user-menu.tsx`

## Parent

[auth](../README.md)
