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

// The label stays "Want to try" in both states so the accessible name matches what is
// visible; aria-pressed and the filled mark carry the saved state.
export function SaveDrinkButton({ drinkId, compact = false, className }: SaveDrinkButtonProps) {
  const { saved, toggle, pending } = useSavedDrinkToggle(drinkId);

  return (
    <Button
      type="button"
      variant="outline"
      size={compact ? 'icon' : 'default'}
      aria-pressed={saved}
      aria-label={compact ? 'Want to try' : undefined}
      title={compact ? 'Want to try' : undefined}
      disabled={pending}
      onClick={toggle}
      className={cn(
        'bg-card',
        !compact && 'min-h-11 md:min-h-0',
        compact && 'relative h-8 w-8 rounded-full after:absolute after:-inset-1.5',
        className
      )}
    >
      <Bookmark aria-hidden="true" className={cn(saved && 'fill-current')} />
      {!compact && 'Want to try'}
    </Button>
  );
}
