# lib

## Purpose

Shared, cross-cutting utilities: constants, error handling, logging, and small helpers.

## Contents

- `constants/`
- `errors/`
- `images/`
- `logger.ts`
- `security/`
- `sentry/`
- `utils/`

## Connectivity

`constants/` and `utils/` are consumed throughout `src/`. `errors/` standardizes API error responses on top of `src/integrations/error.ts`'s `APIError` type. `images/` redraws a photo as a stripped, resized JPEG before upload. `security/csp.ts` builds the Content-Security-Policy (nonce-based `script-src`, image sources) that `src/proxy.ts` sets on each request. `sentry/` holds the Sentry setup shared by the instrumentation files: init options, the PII scrubber and a lazy client capture helper. `logger.ts` is the single pino instance that `errors/error-log-handler.ts` and `utils/with-logging.ts` both write through.

## Parent

[src](../README.md)
