'use client';

import { ChevronDown } from 'lucide-react';
import { useId, useRef, useState, type ReactNode, type RefObject } from 'react';
import { flushSync } from 'react-dom';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

// Optional fields kept out of the way. A field hidden here can still fail validation, so
// `revealError` opens the panel and focuses the first of `fields` (in screen order) that did.
export function useMoreFields<Name extends string>(fields: readonly Name[], startOpen = false) {
  const [open, setOpen] = useState(startOpen);
  const panelRef = useRef<HTMLDivElement>(null);

  function revealError(errors: Partial<Record<Name, unknown>>) {
    const first = fields.find((name) => errors[name]);
    if (!first) return;
    // The panel has to be visible before anything in it can take focus.
    flushSync(() => setOpen(true));
    panelRef.current
      ?.querySelector<HTMLElement>(
        `[data-field="${first}"] :is(input, textarea, button):not([tabindex="-1"]):not(:disabled)`
      )
      ?.focus();
  }

  return { open, setOpen, panelRef, revealError };
}

interface MoreFieldsProps {
  label: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  panelRef: RefObject<HTMLDivElement | null>;
  children: ReactNode;
}

// Hidden rather than unmounted, so answers survive closing it.
export function MoreFields({ label, open, onOpenChange, panelRef, children }: MoreFieldsProps) {
  const panelId = useId();
  return (
    <div>
      <Button
        type="button"
        variant="ghost"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => onOpenChange(!open)}
        className="min-h-11 px-0 has-[>svg]:px-0"
      >
        <ChevronDown
          aria-hidden="true"
          className={cn('transition-transform', open && 'rotate-180')}
        />
        {label}
      </Button>
      <div id={panelId} ref={panelRef} hidden={!open} className="space-y-4 pt-2">
        {children}
      </div>
    </div>
  );
}
