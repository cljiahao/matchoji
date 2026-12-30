import { Button } from '@/components/ui/button';
import {
  DrinkRow,
  RateFromListButton,
  cityBySlug,
  directionsHref,
  type LocatedDrinkListing,
} from '@/features/cafes';

// The reader's saved drinks, each with the two things they do next: go there, then rate it.
// Rating needs a RateFromList above, since a rated drink leaves this list.
export function SavedToTry({ drinks }: { drinks: LocatedDrinkListing[] }) {
  if (drinks.length === 0) return null;
  return (
    <section aria-labelledby="want-to-try" className="space-y-4">
      <h2 id="want-to-try" className="text-2xl font-bold tracking-tight">
        You want to try
      </h2>
      <ul className="grid items-start gap-4 sm:grid-cols-2">
        {drinks.map((drink) => (
          <li key={drink.id} className="min-w-0 space-y-2 wrap-anywhere">
            <DrinkRow drink={drink} showCafe showArea />
            <div className="flex flex-wrap gap-2">
              <RateFromListButton drink={drink} />
              <Button asChild variant="outline" size="lg" className="min-h-11">
                <a
                  href={directionsHref({
                    ...drink.cafeLocation,
                    name: drink.cafe.name,
                    area: drink.cafe.area,
                    cityName: cityBySlug(drink.cafe.citySlug)?.name,
                  })}
                  aria-label={`Directions to ${drink.cafe.name} for ${drink.name}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Directions
                </a>
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
