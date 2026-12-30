'use client';

import { Bookmark } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

import { useSavedDrinkToggle } from '../hooks/use-saved-drinks';

interface SaveDrinkButtonProps {
  drinkId: string;
  // Icon-only for a list row; the accessible name stays the same.
  compact?: boolean;
  className?: string;
}

interface SaveDrinkToggleProps {
  saved: boolean;
  pending: boolean;
  onToggle: () => void;
  compact?: boolean;
  className?: string;
}

// The label stays "Want to try" in both states so the accessible name matches what is
// visible; aria-pressed and the filled mark carry the saved state.
export function SaveDrinkToggle({
  saved,
  pending,
  onToggle,
  compact = false,
  className,
}: SaveDrinkToggleProps) {
  return (
    <Button
      type="button"
      variant="outline"
      size={compact ? 'icon' : 'default'}
      aria-pressed={saved}
      aria-label={compact ? 'Want to try' : undefined}
      title={compact ? 'Want to try' : undefined}
      disabled={pending}
      onClick={onToggle}
      className={cn(
        'bg-card',
        !compact && 'min-h-11 md:min-h-0',
        // The overlay is measured from inside the 1px border: 30px plus 7px a side is 44px.
        compact && 'relative h-8 w-8 rounded-full after:absolute after:-inset-[7px]',
        className
      )}
    >
      <Bookmark aria-hidden="true" className={cn(saved && 'fill-current')} />
      {!compact && 'Want to try'}
    </Button>
  );
}

export function SaveDrinkButton({ drinkId, ...props }: SaveDrinkButtonProps) {
  const { saved, toggle, pending } = useSavedDrinkToggle(drinkId);
  return <SaveDrinkToggle saved={saved} pending={pending} onToggle={toggle} {...props} />;
}
