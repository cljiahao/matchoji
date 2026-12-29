# utils

## Purpose

Small cross-cutting helpers: the `cn()` class-name merger, request-origin resolution, and the API-route logging wrapper (which keeps a caller's `x-request-id` only when it is up to
64 letters, digits, `_` or `-`).

## Contents

- `index.ts`
- `request-origin.ts`
- `tea-spelling.test.ts`
- `tea-spelling.ts`: hojicha, houjicha and hōjicha are one word to every name search
- `with-logging.ts`

## Parent

[lib](../README.md)
