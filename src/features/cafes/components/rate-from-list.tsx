'use client';

import { createContext, useContext, useRef, useState, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { useSession, useSignInPrompt } from '@/features/auth';

import { LOG_DIALOG_CLASS } from '../lib/dialog-class';
import { logReturnPath } from '../lib/log-intent';
import { restoreFocus } from '../lib/restore-focus';
import type { FlowDrink } from '../types';
import { LazyDrinkLogFlow } from './lazy-drink-log-flow';

const RateContext = createContext<((drink: FlowDrink, from: HTMLElement) => void) | null>(null);

// One dialog for a list whose rows leave it once rated, such as saved drinks: saving refreshes
// the page, and a dialog owned by a row would vanish with its confirmation. Keep it mounted even
// while the list is empty.
export function RateFromList({ children }: { children: ReactNode }) {
  const [drink, setDrink] = useState<FlowDrink | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const opener = useRef<HTMLElement | null>(null);
  const { session } = useSession();
  const promptSignIn = useSignInPrompt();

  // The session is read on the click, so one that lapsed since the page loaded asks for sign-in.
  function open(next: FlowDrink, from: HTMLElement) {
    if (!session) {
      promptSignIn({
        reason: 'Sign in to rate café drinks.',
        nextPath: logReturnPath(window.location, {
          log: 'drink',
          logCafe: next.cafe.slug,
          logDrink: next.slug,
        }),
      });
      return;
    }
    opener.current = from;
    setDrink(next);
    setIsOpen(true);
  }

  return (
    <RateContext.Provider value={open}>
      {children}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent
          className={LOG_DIALOG_CLASS}
          // There is no DialogTrigger to return focus to, so it goes back to the button used.
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            restoreFocus(opener.current);
          }}
        >
          {drink && <LazyDrinkLogFlow initialDrink={drink} onDone={() => setIsOpen(false)} />}
        </DialogContent>
      </Dialog>
    </RateContext.Provider>
  );
}

export function RateFromListButton({ drink }: { drink: FlowDrink }) {
  const open = useContext(RateContext);
  const { isLoading } = useSession();
  if (!open) return null;
  return (
    <Button
      type="button"
      size="lg"
      disabled={isLoading}
      onClick={(event) => open(drink, event.currentTarget)}
      // Starts with the visible words, then tells the buttons of one list apart.
      aria-label={`Rate it: ${drink.name} at ${drink.cafe.name}`}
      className="min-h-11"
    >
      Rate it
    </Button>
  );
}
