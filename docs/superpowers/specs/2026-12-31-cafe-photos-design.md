# Matchoji: café and drink photos (design)

Date: 2026-12-31. Status: approved by the owner 2027-01-01, including §9 and the `DESIGN.md` and `PRODUCT.md` updates.
The first builder adds it to the repo as `docs/superpowers/specs/2026-12-31-cafe-photos-design.md`.

Each decision is marked **Owner** (chosen by the owner) or **Proposed** (my call; approving this document accepts it). It replaces the "Café photo upload: dropped for now" line in §9 of the 2026-12-30 redesign spec.

## 1. Why

Matchoji has 19 cafés and 40 drinks but no photos. A reader deciding whether a drink is worth the trip wants to see it.

## 2. What we build

- Photos of cafés and of drinks. (Owner)
- Only admins upload. (Owner)
- One main photo each. A new one replaces the old one. (Owner)
- Shown on the café page, drink page, café cards and share images. Home and drink rows stay text-only. (Owner)

Not in this version: galleries, uploads by tasters or visitors, an approval queue, cropping, and copying a photo from a rating to its drink.

Failures even if it works: an invented photo, one used without permission, a stored photo that reveals where it was taken through its hidden data, or pages that look broken because most cafés have no photo.

## 3. How it works today

- Cafés have no photo field. Drinks have a photo link and credit, which an admin types in.
- A drink photo link to any other website is saved but does not display in production, because the security policy only allows images from our own storage.
- An admin-only storage bucket, `product-images`, is live (5 MB limit; JPEG, PNG, WebP, AVIF).
- Rating photos are uploaded exactly as taken, so hidden data such as GPS location stays in a public file. No ratings were live on 2026-12-30.

## 4. Approaches considered

Where the café photo is recorded:

1. **A small new table, `cafe_photos` (picked, Proposed).** If the table is missing, the site shows no café photos and everything else works. The code already handles missing tables this way.
2. **New columns on `cafes`.** Tidier, but every café page would fail if the code went live before the SQL. It also means rebuilding the admin view and an edit function.
3. **Files only, named after the café.** No SQL, but nowhere to keep the credit, and no audit record.

Where the files live: the existing `product-images` bucket, under `cafes/<id>/` and `drinks/<id>/` (Proposed). Its rules already allow only admins to write, so drink photos need no SQL at all. The bucket name is slightly off, but visitors never see it.

## 5. Uploading (Proposed)

In the admin "Edit a café" and "Edit a drink" forms:

```
Photo
[ current photo, if any ]
[ Choose photo ]   [ Remove photo ]
Photo credit       [ foodcnl                ]
[ ] I took this photo, or have permission to use it here.
Avoid photos where strangers can be recognised.
[ Save photo ]
```

- It saves separately from the rest of the form. It replaces the drink form's "Photo link" and "Photo credit" fields.
- Saving a new photo needs both the credit and the tick. The tick is a reminder and is not stored. The credit is stored and shown.
- The credit can be edited without choosing a new photo.
- Photos from a café's website or Instagram need that café's permission first.

**Processing.** Before upload, the browser redraws the photo as a new JPEG, at most 1200px on its long edge, on a white background. This removes hidden data, including location, and keeps files small. If the browser cannot redraw it, the upload is refused with "This photo could not be read. Save it as a JPEG and try again." The original is never uploaded. The existing `downscaleImage` cannot be used as it is, because it sends the original when it fails.

**Limits.** Files over 20 MB are refused before processing. The bucket's 5 MB limit applies to the result.

**Replacing and removing.** Upload the new file, save the record, then delete the old file. If saving fails, delete the new file. If deleting the old file fails, tell the admin. Only files in our own bucket are ever deleted. File names are random, so a replacement shows at once.

## 6. Where photos show (Proposed)

| Place             | With a photo                                                                                                                         | Without                           |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------- |
| Café page         | Phone: 16:9 under the address links, so the verdict stays near the top. Wide screens: to the right of the name. Credit line below it | Exactly today's page              |
| Café card         | An 80px square at the right of the card                                                                                              | Exactly today's card              |
| Drink page        | As today, with its credit                                                                                                            | As today                          |
| Café share image  | Photo panel on the left, as on the drink share image                                                                                 | Today's card                      |
| Drink share image | As today                                                                                                                             | As today                          |
| Search data       | The café's photo                                                                                                                     | First drink photo found, as today |

```
Café card
+--------------------------------------+
| Café name                   +------+ |
| Tanjong Pagar · 3 drinks    |photo | |
| 4.5 Taster                  +------+ |
+--------------------------------------+
```

No placeholder is shown for a missing photo. A small square lets cards with and without photos sit together without looking uneven. Card photos load only as they scroll into view. Image descriptions are "Photo of <café>" on the page; on cards the photo is decorative, because the name is beside it. A café photo that fails to load is hidden.

## 7. Data

One migration, for cafés only: `cafe_photos` with `cafe_id` (primary key, to `cafes`, cascade on delete), `path` (must be a file under that café's own folder), `credit` (required, up to 200 characters) and `updated_at`.

- Anyone who can see the café can see its photo row. Only admins can add, change or remove one.
- Changes go to the audit log through the existing trigger.
- Safe to run twice. The site works before it is applied. Until then, the café photo control says "Café photos need the database update first."

Drinks keep `photo_url` and `photo_credit` and are saved through the existing `update_drink`.

## 8. Moderation, takedown and deleted accounts (Proposed)

- Only admins publish, so there is no queue, and photos are not added to content reports.
- The footer's "Photo removal requests" link stays the way to ask. The admin then uses "Remove photo", which removes the record and the file. Copies in caches, search engines or already shared previews can last longer.
- Café and drink photos belong to the guide, so they stay if the admin who uploaded them deletes their account. Rating photos are still deleted with the account, as today.
- When a duplicate café or drink is merged, the kept one keeps its own photo. The duplicate's photo is no longer shown, but its file stays, so remove it before merging.

## 9. Rating photos (Proposed, can be dropped)

Use the same redraw step for photos attached to ratings, so visitors' locations are never published. It applies to new uploads only. This was not part of the request, but the fix is small and best done before real ratings arrive.

## 10. Build order

| Slice                          | Contents                                                                                                                                         | Needs           |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ | --------------- |
| 1. Photo tool and drink photos | Shared redraw step in `src/lib`, the upload control, the drink form, this document                                                               | Nothing. No SQL |
| 2. Café photos                 | Migration, café form, café page, café card, share image, search data, and the matching lines in `DESIGN.md` and `PRODUCT.md` if the owner agrees | Slice 1 merged  |
| 3. Rating photos               | §9                                                                                                                                               | Slice 1 merged  |

Slices 2 and 3 can run at the same time.

Tests cover: hidden data is gone and a failed redraw uploads nothing; replace, remove and failed-save clean-up; non-admins cannot write; every page with and without a photo; and a missing `cafe_photos` table.

## 11. What the owner does

1. Apply the one migration for slice 2 in the Supabase SQL editor.
2. Upload real photos, and check the admin forms while signed in. Builders cannot sign in.

## 12. Left to the builder

Component names, exact spacing and small copy within `DESIGN.md`, and how the café photo is read alongside the café.
