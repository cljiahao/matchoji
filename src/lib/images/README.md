# images

## Purpose

`redrawPhoto(file)` redraws a photo in the browser as a new JPEG, at most 1200px on the long
edge, on white and with the EXIF orientation applied, so no hidden data (GPS location included)
is uploaded. It refuses files over 20 MB and throws `PhotoError` on any decode, canvas or encode
failure; it never returns the original.

## Contents

- `index.ts`
- `redraw-photo.test.ts`
- `redraw-photo.ts`

## Parent

[lib](../README.md)
