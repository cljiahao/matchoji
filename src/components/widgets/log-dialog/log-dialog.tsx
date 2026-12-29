'use client';

import { Slot } from 'radix-ui';
import { type ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { useSession, useSignInPrompt } from '@/features/auth';
import { logReturnPath, type LogIntent } from '@/features/cafes';

import { LogDialogHost, useOpenLog, type LogStart } from './log-dialog-host';

interface LogDialogProps {
  trigger?: ReactNode;
  initial?: LogStart;
}

// What sign-in has to carry back so the same dialog can be reopened.
function intentFor(initial: LogStart | undefined): LogIntent {
  if (!initial) return { log: 'drink' };
  if (initial.kind === 'tea') return { log: 'tea' };
  if ('addCafe' in initial) return { log: 'add-cafe' };
  if ('cafe' in initial) return { log: 'drink', logCafe: initial.cafe.slug };
  return { log: 'drink', logCafe: initial.drink.cafe.slug, logDrink: initial.drink.slug };
}

// The app-wide entry point for logging: a button that opens the shell's log dialog on a café
// drink, or from there a tea brewed at home. Logging needs an account, so a signed-out visitor
// gets the sign-in dialog instead.
export function LogDialog(props: LogDialogProps) {
  const { trigger, initial } = props;
  const openLog = useOpenLog();
  const { session, isLoading: sessionLoading } = useSession();
  const promptSignIn = useSignInPrompt();

  // A button outside the app shell gets a dialog of its own.
  if (!openLog) {
    return (
      <LogDialogHost>
        <LogDialog {...props} />
      </LogDialogHost>
    );
  }

  return (
    <Slot.Root
      aria-haspopup="dialog"
      // Slot's types cover any element; the trigger is a button, so it can be disabled.
      {...{ disabled: sessionLoading }}
      onClick={(event) => {
        if (session) {
          openLog(initial, event.currentTarget);
          return;
        }
        promptSignIn({
          reason: 'Sign in to log and rate what you try.',
          nextPath: logReturnPath(window.location, intentFor(initial)),
        });
      }}
    >
      {trigger ?? <Button className="min-h-11">Log a drink</Button>}
    </Slot.Root>
  );
}
