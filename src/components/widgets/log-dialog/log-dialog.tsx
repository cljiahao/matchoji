'use client';

import { useState, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { useSession, useSignInPrompt } from '@/features/auth';
import {
  LazyDrinkLogFlow,
  logReturnPath,
  type FlowCafe,
  type FlowDrink,
  type LogIntent,
} from '@/features/cafes';
import { LogTastingFlow, type PrepPreset } from '@/features/reviews';

interface LogDialogProps {
  // `null` renders no button, for a dialog that is opened by `defaultOpen` alone.
  trigger?: ReactNode;
  defaultOpen?: boolean;
  // Where to start: a recipe logs a tea with its brew settings, a drink or café page logs there,
  // and `addCafe` opens on the add-café form, for pages with no café to pick yet.
  initial?:
    | { kind: 'tea'; prep?: PrepPreset }
    | { kind: 'drink'; drink: FlowDrink }
    | { kind: 'drink'; cafe: FlowCafe }
    | { kind: 'drink'; addCafe: true };
}

// What sign-in has to carry back so the same dialog can be reopened.
function intentFor(initial: LogDialogProps['initial']): LogIntent {
  if (!initial) return { log: 'drink' };
  if (initial.kind === 'tea') return { log: 'tea' };
  if ('addCafe' in initial) return { log: 'add-cafe' };
  if ('cafe' in initial) return { log: 'drink', logCafe: initial.cafe.slug };
  return { log: 'drink', logCafe: initial.drink.cafe.slug, logDrink: initial.drink.slug };
}

// The app-wide entry point for logging: a café drink, or from there a tea brewed at home.
// Logging needs an account, so a signed-out visitor gets the sign-in dialog instead. Closing
// unmounts the flow, so each opening starts fresh.
export function LogDialog({ trigger, initial, defaultOpen = false }: LogDialogProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [brewedAtHome, setBrewedAtHome] = useState(false);

  const { session, isLoading: sessionLoading } = useSession();
  const promptSignIn = useSignInPrompt();

  function handleOpenChange(next: boolean) {
    if (next && !session) {
      if (!sessionLoading) {
        promptSignIn({
          reason: 'Sign in to log and rate what you try.',
          nextPath: logReturnPath(window.location, intentFor(initial)),
        });
      }
      return;
    }
    setOpen(next);
    if (!next) setBrewedAtHome(false);
  }

  const close = () => handleOpenChange(false);

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {trigger !== null && (
        <DialogTrigger asChild disabled={sessionLoading}>
          {trigger ?? <Button className="min-h-11">Log a drink</Button>}
        </DialogTrigger>
      )}
      <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-3xl sm:max-w-lg">
        {initial?.kind === 'tea' || brewedAtHome ? (
          <LogTastingFlow
            prep={initial?.kind === 'tea' ? initial.prep : undefined}
            onClose={close}
          />
        ) : (
          <LazyDrinkLogFlow
            initialDrink={initial && 'drink' in initial ? initial.drink : undefined}
            initialCafe={initial && 'cafe' in initial ? initial.cafe : undefined}
            startAtAddCafe={initial !== undefined && 'addCafe' in initial}
            onBrewedAtHome={initial ? undefined : () => setBrewedAtHome(true)}
            onDone={close}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
