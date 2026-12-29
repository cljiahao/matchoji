# components

## Purpose

`ScorePair` shows the taster score and the community score side by side (a compact form for lists), hides an empty side, says "Not yet rated" once when neither exists (the compact form shows nothing instead), and shows "n paid/gifted" under the taster review count when it applies. `PendingNotice` is the "Awaiting review" box on a pending café or drink; with `mine` it tells the person who added it that they can rate now. `CafeCard` and `DrinkRow` are link cards for lists. `DrinkRow` takes an optional `action` (such as a save button), placed beside the link, never inside it. `CitySwitch` (client) links to `?city=` and also remembers the choice in the `matchoji-city` cookie. `CafeFilters` (client) is a GET form for area and taster-reviewed only, so filtered lists are shareable URLs; a change applies at once, a `<noscript>` button submits it without JavaScript, and it renders nothing when it is given no control that could narrow the list. `CafeCard` and `DrinkRow` take `showCity` for lists that span cities. The add-drink form's style list has no iced option: Served says hot or iced.

The logging UI. `DrinkLogFlow` (default export, loaded through `LazyDrinkLogFlow` so no page carries it until the log dialog opens) walks café search, add café, drink search, add drink, rating and a saved confirmation (link to the drink, "Log another here", a note while the café or drink awaits approval). It starts at rating when given a drink and at the drink search when given a café, and Back changes either; focus moves to the new step's heading, and a failed taster lookup shows Try again rather than the wrong form. `SearchCombobox` is the accessible list autocomplete both searches use; pending items are marked "awaiting review". `AddCafeForm` and `AddDrinkForm` are the add steps. `DrinkReviewForm` rates or edits a drink: stars, notes, date, flavour notes, five optional 1-5 scales (`ScaleInput`; roast for hojicha only), a photo, and for a trusted taster the Instagram post link and `DisclosureRadios` (a fieldset whose legend is the visible question, none checked). `RateThisDrink` is the drink page's button and `LogHere` / `LogHereButton` the café page's, each behind a sign-in gate that comes back to the same place; `LogHere` owns one dialog above the page so a refresh cannot unmount it, and returns focus to the button used, or to `main` once it is gone. `DrinkLogFlow` disables Back while a rating saves, so the confirmation always names the drink that was rated. `OptionSelect` adapts the select to `CustomFormField`.

`DrinkLogFlow` takes `startAtAddCafe` to open on the add-café form, and `onBrewedAtHome` to offer the tea flow beside the café search. `AddCafeForm` starts on the visitor's chosen city.

`SearchCombobox` offers its add-new button below the results whenever the query is searchable and the request succeeded, not only on zero results; on a query error it shows the error and no button. `DrinkReviewForm` shows `drinkReviewErrorMessage` when a save fails.

## Contents

- `add-cafe-form.tsx`
- `add-cafe-form.test.tsx`
- `add-drink-form.tsx`
- `cafe-card.tsx`
- `cafe-filters.test.tsx`
- `cafe-filters.tsx`
- `city-switch.test.tsx`
- `city-switch.tsx`
- `disclosure-radios.tsx`
- `drink-log-flow-stale.test.tsx`
- `drink-log-flow.test.tsx`
- `drink-log-flow.tsx`
- `drink-review-form.test.tsx`
- `drink-review-form.tsx`
- `drink-row.test.tsx`
- `drink-row.tsx`
- `index.ts`
- `lazy-drink-log-flow.tsx`
- `log-here.test.tsx`
- `log-here.tsx`
- `option-select.tsx`
- `pending-notice.test.tsx`
- `pending-notice.tsx`
- `rate-this-drink.test.tsx`
- `rate-this-drink.tsx`
- `scale-input.tsx`
- `score-pair.test.tsx`
- `score-pair.tsx`
- `search-combobox.tsx`
- `search-combobox.test.tsx`

## Parent

[cafes](../README.md)
