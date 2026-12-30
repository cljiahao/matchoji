import Link from 'next/link';

import { drinksHref, type CitySlug } from '@/features/cafes';
import { CATEGORY_STYLES } from '@/features/products';
import { cn } from '@/lib/utils';

const BASES = ['hojicha', 'matcha'] as const;

export type DrinkCounts = Record<(typeof BASES)[number], number>;

export function BaseTiles({ city, counts }: { city: CitySlug; counts: DrinkCounts }) {
  return (
    <ul aria-label="Browse by tea" className="grid grid-cols-2 gap-4 sm:gap-6">
      {BASES.map((base) => (
        <li key={base}>
          <Link
            href={drinksHref({ city, base })}
            className={cn(
              'focus-visible:ring-ring flex h-full flex-col gap-1 rounded-2xl p-5 transition hover:brightness-[0.97] focus-visible:ring-2 focus-visible:outline-none sm:p-8',
              CATEGORY_STYLES[base].tint
            )}
          >
            <span className="text-2xl font-bold tracking-tight sm:text-4xl">
              {CATEGORY_STYLES[base].label}
            </span>
            <span className="text-sm font-semibold tabular-nums">
              {counts[base]} {counts[base] === 1 ? 'drink' : 'drinks'}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
