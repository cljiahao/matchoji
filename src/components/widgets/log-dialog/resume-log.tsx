'use client';

import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';

import { useSession } from '@/features/auth';
import {
  findCafeBySlug,
  findDrinkBySlugs,
  readLogIntent,
  withoutLogIntent,
  type LogIntent,
} from '@/features/cafes';
import { createClient } from '@/integrations/supabase/client';

import { LogDialogHost, useOpenLog, type LogStart } from './log-dialog-host';

// A café or drink that has since gone falls back to the café search, never to an error.
async function loadInitial({
  log,
  logCafe,
  logDrink,
  logName,
}: LogIntent): Promise<LogStart | null> {
  if (log === 'tea') return { kind: 'tea' };
  if (log === 'add-cafe') return { kind: 'drink', addCafe: true, name: logName };
  if (!logCafe) return null;
  const supabase = createClient();
  if (logDrink) {
    const drink = await findDrinkBySlugs(supabase, logCafe, logDrink);
    if (drink) return { kind: 'drink', drink };
  }
  const cafe = await findCafeBySlug(supabase, logCafe);
  return cafe ? { kind: 'drink', cafe } : null;
}

// Reopens the log dialog after Google sign-in. A page holds several LogDialogs, so none of them
// reads the URL: this one, mounted once in the shell, does.
export function ResumeLog() {
  const openLog = useOpenLog();
  const opened = useRef(false);
  const { session, isLoading } = useSession();
  // Read once: the server has no URL to read, and renders nothing here either way.
  const [found] = useState(() =>
    typeof window === 'undefined' ? null : readLogIntent(window.location.search)
  );

  // Dropped from the URL, so a reload or a shared link does not open the dialog again.
  useEffect(() => {
    if (isLoading || !found) return;
    window.history.replaceState(null, '', withoutLogIntent(window.location));
  }, [isLoading, found]);

  const intent = !isLoading && session ? found : null;

  const target = useQuery({
    queryKey: ['resume-log', intent],
    queryFn: () => (intent ? loadInitial(intent) : null),
    enabled: intent !== null,
    retry: 1,
    gcTime: 0,
  });

  const ready = intent !== null && !target.isPending;
  const start = target.data ?? undefined;
  useEffect(() => {
    if (!openLog || !ready || opened.current) return;
    opened.current = true;
    openLog(start, null);
  }, [openLog, ready, start]);

  // Outside the app shell there is no dialog to open, so this brings its own.
  if (openLog) return null;
  return (
    <LogDialogHost>
      <ResumeLog />
    </LogDialogHost>
  );
}
