import type { init } from '@sentry/nextjs';

import { scrubEvent } from './scrub';

// @sentry/nextjs 11 replaced sendDefaultPii with dataCollection, and with it unset the SDK
// collects user IP, cookies, headers and request bodies by default. Only beforeSend (scrubEvent)
// strips that from error events; it does not see traces, which SDK 11 streams as spans. Shared by
// the server, edge and browser runtimes. Returns nothing without a DSN so callers skip
// Sentry.init entirely: no SDK work and no network calls.
export function initSentry(dsn: string | undefined, sentryInit: typeof init): boolean {
  if (!dsn) return false;
  sentryInit({
    dsn,
    tracesSampleRate: 0.1,
    beforeSend: scrubEvent,
  });
  return true;
}
