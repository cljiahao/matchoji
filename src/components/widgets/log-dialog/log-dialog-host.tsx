'use client';

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

import { Dialog, DialogContent } from '@/components/ui/dialog';
import { LazyDrinkLogFlow, restoreFocus, type FlowCafe, type FlowDrink } from '@/features/cafes';
import { LogTastingFlow, type PrepPreset } from '@/features/reviews';

// Where to start: a recipe logs a tea with its brew settings, a drink or café page logs there,
// and `addCafe` opens on the add-café form, for pages with no café to pick yet.
export type LogStart =
  | { kind: 'tea'; prep?: PrepPreset }
  | { kind: 'drink'; drink: FlowDrink }
  | { kind: 'drink'; cafe: FlowCafe }
  | { kind: 'drink'; addCafe: true };

type OpenLog = (initial: LogStart | undefined, opener: HTMLElement | null) => void;

const LogDialogContext = createContext<OpenLog | null>(null);

export const useOpenLog = () => useContext(LogDialogContext);

function LogFlow({ initial, onClose }: { initial?: LogStart; onClose: () => void }) {
  const [brewedAtHome, setBrewedAtHome] = useState(false);

  if (initial?.kind === 'tea' || brewedAtHome) {
    return (
      <LogTastingFlow prep={initial?.kind === 'tea' ? initial.prep : undefined} onClose={onClose} />
    );
  }
  return (
    <LazyDrinkLogFlow
      initialDrink={initial && 'drink' in initial ? initial.drink : undefined}
      initialCafe={initial && 'cafe' in initial ? initial.cafe : undefined}
      startAtAddCafe={initial !== undefined && 'addCafe' in initial}
      onBrewedAtHome={initial ? undefined : () => setBrewedAtHome(true)}
      onDone={onClose}
    />
  );
}

// The one log dialog, mounted around the app shell: saving a rating refreshes the page, which can
// remove the button that opened it, and a dialog owned by that button would vanish with its
// confirmation. Closing unmounts the flow, so each opening starts fresh.
export function LogDialogHost({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<{ initial?: LogStart } | null>(null);
  const opener = useRef<HTMLElement | null>(null);

  const open = useCallback<OpenLog>((initial, from) => {
    opener.current = from;
    setRequest({ initial });
  }, []);

  const close = () => setRequest(null);

  return (
    <LogDialogContext.Provider value={open}>
      {children}
      <Dialog open={request !== null} onOpenChange={(next) => !next && close()}>
        <DialogContent
          className="max-h-[90dvh] overflow-y-auto rounded-3xl sm:max-w-lg"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            restoreFocus(opener.current);
          }}
        >
          <LogFlow initial={request?.initial} onClose={close} />
        </DialogContent>
      </Dialog>
    </LogDialogContext.Provider>
  );
}
