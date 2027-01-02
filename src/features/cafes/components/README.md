# components

## Purpose

`ScorePair` shows the taster score and the community score side by side (a compact form for lists), hides an empty side, says "Not yet rated" once when neither exists (the compact form shows nothing instead), and shows "n paid/gifted" under the taster review count when it applies. `PendingNotice` is the "Awaiting review" box on a pending café or drink; with `mine` it tells the person who added it that they can rate now. `CafeCard` and `DrinkRow` are link cards for lists. `DrinkRow` takes an optional `action` (such as a save button), placed beside the link, never inside it. `VerdictCard` is one trusted-taster review of one drink: photo, drink, café (off with `showCafe={false}`), stars, disclosure label, the first lines of the notes, the Instagram link, the taster (linked only with an `authorId`) and the tasting date. `CitySwitch` (client) links to `?city=`, with any filters given in `keep`, and also remembers the choice in the `matchoji-city` cookie. `DrinkFilters` (client) is the Drinks page's GET form for tea, style and area; a change applies at once and returns to page 1. `CafeFilters` (client) is a GET form for area and taster-reviewed only, so filtered lists are shareable URLs; a change applies at once, a `<noscript>` button submits it without JavaScript, and it renders nothing when it is given no control that could narrow the list. `CafeCard` and `DrinkRow` take `showCity` for lists that span cities, and `DrinkRow` takes `showArea` to name the café's area. The add-drink form's style list has no iced option: Served says hot or iced.

The rating UI. `DrinkLogFlow` (default export, loaded through `LazyDrinkLogFlow` so no page carries it until the log dialog opens) walks café search, add café, drink search, add drink, rating and a saved confirmation ("See the drink", "Share", "Rate another here", and a note that a pending café or drink is being checked and the person will be notified). It starts at rating when given a drink and at the drink search when given a café, and Back changes either; focus moves to the new step's heading, and a failed taster lookup shows Try again rather than the wrong form. A signed-out person can pick a café and drink; rating and adding ask for sign-in first, with a return path that reopens on what was picked. A newly added café goes straight to adding its drink. `SearchCombobox` is the accessible list autocomplete both searches use; pending items are marked "awaiting review". `AddCafeForm` (name and city, the rest behind "Add area, address or links") and `AddDrinkForm` are the add steps. `DrinkReviewForm` rates or edits a drink: stars, notes and a photo, with the date, flavour notes and five optional 1-5 scales (`ScaleInput`; roast for hojicha only) behind "Add taste details". For a trusted taster the date, the Instagram post link and `DisclosureRadios` (a fieldset whose legend is the visible question, none checked) are always shown. `MoreFields` / `useMoreFields` is that expander: it keeps hidden answers, and opens and focuses a hidden field that fails validation. An edit opens on the details only if it has flavour notes or scales. `ShareDrinkButton` uses the share sheet, or copies the link and announces it where there is none or it fails; it is not offered while the café or drink is being checked. The add buttons wait for the session, so a click is never dropped. `RateThisDrink` is the drink page's button, behind a sign-in gate, since its drink is already chosen; `LogHere` / `LogHereButton` is the café page's, which opens signed out too. `LogHere` owns one dialog above the page so a refresh cannot unmount it, and returns focus to the button used, or to `main` once it is gone. `RateFromList` / `RateFromListButton` do the same for a list whose rows leave it once rated (home's saved drinks): one dialog above the list, kept mounted while the list is empty, with a sign-in prompt for a lapsed session. `DrinkLogFlow` disables Back while a rating saves, so the confirmation always names the drink that was rated. `OptionSelect` adapts the select to `CustomFormField`.

`DrinkLogFlow` takes `startAtAddCafe` to open on the add-café form (`initialCafeName` prefills it), and `onBrewedAtHome` to offer the tea flow beside the café search. `AddCafeForm` starts on the visitor's chosen city.

`SearchCombobox` offers its add-new button below the results whenever the query is searchable and the request succeeded, not only on zero results; on a query error it shows the error and no button. `DrinkReviewForm` shows `drinkReviewErrorMessage` when a save fails.

`RateThisDrink` sets its own pill shape, because `DialogTrigger` replaces the button's `data-slot`, which the global pill rule selects on.

`CafePhotoFigure` (café page, photo and credit) and `CafeThumbnail` (the square on `CafeCard`, decorative and lazy) drop a photo that fails to load, including one that failed before hydration. Neither shows a placeholder.

## Contents

- `add-cafe-form.tsx`
- `add-cafe-form.test.tsx`
- `add-drink-form.tsx`
- `cafe-card.tsx`
- `cafe-filters.test.tsx`
- `cafe-filters.tsx`
- `cafe-photo.test.tsx`
- `cafe-photo.tsx`
- `city-switch.test.tsx`
- `city-switch.tsx`
- `disclosure-radios.tsx`
- `drink-filters.test.tsx`
- `drink-filters.tsx`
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
- `more-fields.tsx`
- `option-select.tsx`
- `pending-notice.test.tsx`
- `pending-notice.tsx`
- `rate-from-list.tsx`
- `rate-this-drink.test.tsx`
- `rate-this-drink.tsx`
- `scale-input.tsx`
- `score-pair.test.tsx`
- `score-pair.tsx`
- `verdict-card.test.tsx`
- `verdict-card.tsx`
- `search-combobox.tsx`
- `share-drink-button.tsx`
- `search-combobox.test.tsx`

## Parent

[cafes](../README.md)
