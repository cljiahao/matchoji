# components

## Purpose

`ReviewQueueList`: teas awaiting review and shop applications, each with Approve, Reject
(which asks for the reason the submitter will see) and, for teas, "Duplicate of…" plus Merge.
`TeaLinksForm`: pick a catalogue tea, optionally upload its photo, set its shop link. Both
refresh the server page after an action and show the database's refusal as the error.

`TeaPriceForm`: pick a catalogue tea and set its pack price (S$) and pack size (g), or clear both;
validated by `teaPriceSchema` (both above zero, or both empty); it lists the picked tea's last five recorded prices.

`SubmissionQueue`: waiting cafés with their waiting drinks under them, then waiting drinks at other cafés. Each shows every submitted field, can be edited in place, and has Approve, Reject (reason required) and "Duplicate of…" plus Merge; a drink can be approved only at a listed café, and neither the café nor the café with its drinks can be approved while an editor in that group is open. Approved pages are listed under "Just approved" with `ShareLinks` (View page, Copy link). `CafeEditForm` and `DrinkEditForm`: pick an approved row and change only what differs (a drink's tea included; its photo has its own control; a blanked price clears it). The café editor fills latitude and longitude from a pasted Google Maps link or "lat, lng" (restoring the earlier values if the text cannot be read), and offers the city while the café is pending. `TastersForm`: search a person by display name, then grant or revoke the badge, above the list of current tasters. `moderation-controls.tsx` holds the shared Approve/Reject control and `useAction`, which shows the database's own error message.

`AdminTabs`: the admin jobs as tabs, opening on cafés and drinks, with counts on the queues. Panels stay mounted so a half-filled form survives a tab switch, and the active tab is kept in the URL hash (`#places`, `#teas`, `#reports`, `#photo`, `#price`). `TeaSelect`: the catalogue picker the forms share. `TeaLinksForm` shows the picked tea's current photo and credit, and has a Reset button.

`PhotoUploadControl`: a café or drink's one photo, saved apart from the rest of its form. A new
photo needs a credit and the permission tick and is redrawn (`@/lib/images`) before upload; the
credit can be changed alone; removing asks first. It uploads, calls the `onSave` it is given, then
deletes the old file, or the new one if the save failed. It reports a chosen file or edited credit
through `onUnsavedChange` ("Clear changes" drops them), and `DrinkEditor` then holds "Save drink"
back.

Every admin control (tabs, selects, inputs, buttons, and the whole "Remove photo" row) is at least 44px tall.

`ReportsQueue`: open reports, each with the reported text, a reason box, "Remove" and "Keep it".

`TeaLinksForm` also takes an optional photo credit (at most 120 characters, checked by `teaCreditSchema`) and a "Remove photo" checkbox; with no file and no removal the current photo stays. Picking a tea prefills the credit and shop link from its saved values, so editing one never wipes the other; the form clears after a save.

`shops-form.tsx` is the Tea shops tab: add, edit and remove `shop_locations` rows, validated with the shops feature's `shopSchema` (latitude ±90, longitude ±180, https source). The table's admin-only RLS is the real gate.

`TastersForm` searches by display name or Instagram handle and asks for confirmation (an alert dialog) before granting or revoking the trusted-taster badge.

The café editor has the same photo control under its form, in both places it appears, and holds "Save café" back while a photo is unsaved.

## Contents

- `admin-tabs.test.tsx`
- `admin-tabs.tsx`
- `cafe-edit-form.tsx`
- `cafe-photo.test.tsx`
- `drink-edit-form.tsx`
- `drink-photo.test.tsx`
- `edit-forms.test.tsx`
- `moderation-controls.test.tsx`
- `moderation-controls.tsx`
- `photo-upload-control.test.tsx`
- `photo-upload-control.tsx`
- `tasters-form.test.tsx`
- `tasters-form.tsx`
- `index.ts`
- `reports-queue.test.tsx`
- `reports-queue.tsx`
- `review-queue.test.tsx`
- `review-queue.tsx`
- `shops-form.test.tsx`
- `share-links.tsx`
- `shops-form.tsx`
- `submission-queue.test.tsx`
- `submission-queue.tsx`
- `tea-links-form.tsx`
- `tea-price-form.test.tsx`
- `tea-price-form.tsx`
- `tea-select.test.tsx`
- `tea-select.tsx`

## Parent

[admin](../README.md)
