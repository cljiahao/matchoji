'use client';

import { DrinkRow, type DrinkListing } from '@/features/cafes';

import { useListedDrinkToggle } from '../hooks/use-saved-drinks';
import { SaveDrinkToggle } from './save-drink-button';

// A drink taken off stays in its row until the page is left, so a slip is one tap to undo.
function SavedDrink({ drink }: { drink: DrinkListing }) {
  const { saved, takenOff, toggle, pending } = useListedDrinkToggle(drink.id);
  return (
    <li>
      <DrinkRow
        drink={drink}
        showCafe
        showCity
        action={<SaveDrinkToggle saved={saved} pending={pending} onToggle={toggle} compact />}
      />
      <p role="status" className="text-muted-foreground px-5 text-sm">
        {takenOff && (
          <span className="mt-1 block">
            {drink.name} is taken off your list. Press the bookmark to put it back.
          </span>
        )}
      </p>
    </li>
  );
}

export function SavedDrinkList({ drinks }: { drinks: DrinkListing[] }) {
  return (
    <ul className="grid items-start gap-3 sm:grid-cols-2">
      {drinks.map((drink) => (
        <SavedDrink key={drink.id} drink={drink} />
      ))}
    </ul>
  );
}
