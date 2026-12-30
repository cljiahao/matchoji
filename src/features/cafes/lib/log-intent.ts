import { z } from 'zod';

import { SlugSchema } from './slug';

// Google sign-in is a full page load, so what the visitor was about to log rides back in the URL.
const KEYS = ['log', 'logCafe', 'logDrink', 'logName'] as const;

// The values come from a link anyone can write: an unknown intent is ignored, and a malformed
// slug or name is dropped. `logName` only prefills the add-café form, which validates it.
const LogIntentSchema = z.object({
  log: z.enum(['drink', 'add-cafe', 'tea']),
  logCafe: SlugSchema.optional().catch(undefined),
  logDrink: SlugSchema.optional().catch(undefined),
  logName: z.string().trim().min(1).max(80).optional().catch(undefined),
});

export type LogIntent = z.infer<typeof LogIntentSchema>;

interface Page {
  pathname: string;
  search: string;
}

function join(pathname: string, params: URLSearchParams): string {
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}

export function logReturnPath({ pathname, search }: Page, intent: LogIntent): string {
  const params = new URLSearchParams(search);
  for (const key of KEYS) {
    const value = intent[key];
    if (value) params.set(key, value);
    else params.delete(key);
  }
  return join(pathname, params);
}

export function readLogIntent(search: string): LogIntent | null {
  const parsed = LogIntentSchema.safeParse(Object.fromEntries(new URLSearchParams(search)));
  if (!parsed.success) return null;
  return Object.fromEntries(
    Object.entries(parsed.data).filter(([, value]) => value !== undefined)
  ) as LogIntent;
}

export function withoutLogIntent({ pathname, search }: Page): string {
  const params = new URLSearchParams(search);
  for (const key of KEYS) params.delete(key);
  return join(pathname, params);
}
