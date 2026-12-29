'use client';

import { Plus } from 'lucide-react';
import { createContext, useContext, useRef, useState, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { useSession, useSignInPrompt } from '@/features/auth';

import { logReturnPath } from '../lib/log-intent';
import { restoreFocus } from '../lib/restore-focus';
import type { FlowCafe } from '../types';
import { LazyDrinkLogFlow } from './lazy-drink-log-flow';

const LogHereContext = createContext<{
  open: (from: HTMLElement) => void;
  disabled: boolean;
} | null>(null);

// One dialog for a café page, above everything on it: saving a rating refreshes the page, which
// can replace the empty drinks state, and a dialog owned by a button there would vanish with it.
export function LogHere({ cafe, children }: { cafe: FlowCafe; children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const opener = useRef<HTMLElement | null>(null);
  const { session, isLoading } = useSession();
  const promptSignIn = useSignInPrompt();

  function open(from: HTMLElement) {
    if (!session) {
      promptSignIn({
        reason: 'Sign in to rate café drinks.',
        nextPath: logReturnPath(window.location, { log: 'drink', logCafe: cafe.slug }),
      });
      return;
    }
    opener.current = from;
    setIsOpen(true);
  }

  return (
    <LogHereContext.Provider value={{ open, disabled: isLoading }}>
      {children}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent
          className="max-h-[90dvh] overflow-y-auto rounded-3xl sm:max-w-lg"
          // There is no DialogTrigger to return focus to, so it goes back to the button used.
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            restoreFocus(opener.current);
          }}
        >
          <LazyDrinkLogFlow initialCafe={cafe} onDone={() => setIsOpen(false)} />
        </DialogContent>
      </Dialog>
    </LogHereContext.Provider>
  );
}

export function LogHereButton() {
  const logHere = useContext(LogHereContext);
  if (!logHere) return null;
  return (
    <Button
      type="button"
      size="lg"
      onClick={(event) => logHere.open(event.currentTarget)}
      disabled={logHere.disabled}
      className="min-h-11"
    >
      <Plus aria-hidden="true" />
      Log a drink here
    </Button>
  );
}
