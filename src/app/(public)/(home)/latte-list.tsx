import Link from 'next/link';

import { DrinkRow, drinksHref, type CitySlug, type RankedDrinkListing } from '@/features/cafes';
import { CATEGORY_STYLES } from '@/features/products';

interface LatteListProps {
  city: CitySlug;
  base: 'hojicha' | 'matcha';
  drinks: RankedDrinkListing[];
}

export function LatteList({ city, base, drinks }: LatteListProps) {
  const teaTitle = `${CATEGORY_STYLES[base].label} lattes`;
  // "Top" is a claim about ratings, so one unranked drink in the list takes it away.
  const title = drinks.every((d) => d.qualifies) ? `Top ${base} lattes` : teaTitle;
  return (
    <section aria-labelledby={`lattes-${base}`} className="min-w-0 space-y-4">
      <h2 id={`lattes-${base}`} className="text-2xl font-bold tracking-tight">
        {title}
      </h2>
      <ul className="space-y-3">
        {drinks.map((drink) => (
          <li key={drink.id} className="wrap-anywhere">
            <DrinkRow drink={drink} showCafe showArea />
          </li>
        ))}
      </ul>
      <Link
        href={drinksHref({ city, base })}
        className="text-brand inline-flex min-h-11 items-center text-sm font-semibold hover:underline"
      >
        All {base} drinks
      </Link>
    </section>
  );
}
