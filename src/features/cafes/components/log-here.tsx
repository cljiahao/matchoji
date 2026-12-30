'use client';

import { Plus } from 'lucide-react';
import { createContext, useContext, useRef, useState, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';

import { LOG_DIALOG_CLASS } from '../lib/dialog-class';
import { restoreFocus } from '../lib/restore-focus';
import type { FlowCafe } from '../types';
import { LazyDrinkLogFlow } from './lazy-drink-log-flow';

const LogHereContext = createContext<((from: HTMLElement) => void) | null>(null);

// One dialog for a café page, above everything on it: saving a rating refreshes the page, which
// can replace the empty drinks state, and a dialog owned by a button there would vanish with it.
export function LogHere({ cafe, children }: { cafe: FlowCafe; children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const opener = useRef<HTMLElement | null>(null);

  // Signed out, the dialog opens too: the flow asks for sign-in once a drink is picked.
  function open(from: HTMLElement) {
    opener.current = from;
    setIsOpen(true);
  }

  return (
    <LogHereContext.Provider value={open}>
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
          <LazyDrinkLogFlow initialCafe={cafe} onDone={() => setIsOpen(false)} />
        </DialogContent>
      </Dialog>
    </LogHereContext.Provider>
  );
}

export function LogHereButton() {
  const open = useContext(LogHereContext);
  if (!open) return null;
  return (
    <Button
      type="button"
      size="lg"
      onClick={(event) => open(event.currentTarget)}
      className="min-h-11"
    >
      <Plus aria-hidden="true" />
      Rate a drink here
    </Button>
  );
}
