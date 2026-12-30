'use client';

import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { useSession, useSignInPrompt } from '@/features/auth';

import { LOG_DIALOG_CLASS } from '../lib/dialog-class';
import { logReturnPath } from '../lib/log-intent';
import type { FlowDrink } from '../types';
import { LazyDrinkLogFlow } from './lazy-drink-log-flow';

interface RateThisDrinkProps {
  drink: FlowDrink;
}

// The drink page's call to action. Rating needs an account, so a signed-out visitor gets the
// sign-in dialog instead of the form.
export function RateThisDrink({ drink }: RateThisDrinkProps) {
  const [open, setOpen] = useState(false);
  const { session, isLoading: sessionLoading } = useSession();
  const promptSignIn = useSignInPrompt();

  function handleOpenChange(next: boolean) {
    if (next && !session) {
      if (!sessionLoading) {
        promptSignIn({
          reason: 'Sign in to rate café drinks.',
          nextPath: logReturnPath(window.location, {
            log: 'drink',
            logCafe: drink.cafe.slug,
            logDrink: drink.slug,
          }),
        });
      }
      return;
    }
    setOpen(next);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild disabled={sessionLoading}>
        {/* The trigger replaces the button's data-slot, which is what rounds every other one. */}
        <Button className="h-11 w-full rounded-full px-5 sm:w-auto">Rate it</Button>
      </DialogTrigger>
      <DialogContent className={LOG_DIALOG_CLASS}>
        <LazyDrinkLogFlow initialDrink={drink} onDone={() => handleOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
