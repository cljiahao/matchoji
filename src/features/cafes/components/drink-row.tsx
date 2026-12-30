import Link from 'next/link';
import type { ReactNode } from 'react';

import { CategoryBadge } from '@/features/products';
import { cn } from '@/lib/utils';

import { cityBySlug } from '../lib/city';
import { formatPrice } from '../lib/format';
import { drinkHref } from '../lib/hrefs';
import { SERVING_LABELS, STYLE_LABELS } from '../lib/labels';
import type { DrinkListing } from '../types';
import { ScorePair } from './score-pair';

interface DrinkRowProps {
  drink: DrinkListing;
  // Set on lists that span cafés, such as similar drinks.
  showCafe?: boolean;
  // The café's area after its name, where a list is browsed by place.
  showArea?: boolean;
  // Set on lists that span cities, such as search results.
  showCity?: boolean;
  // A control such as a save button. It sits beside the link, never inside it.
  action?: ReactNode;
}

const CARD = 'border-border hover:bg-muted/60 rounded-2xl border transition-colors';
const LINK =
  'focus-visible:ring-ring rounded-2xl p-5 focus-visible:ring-2 focus-visible:outline-none';

export function DrinkRow({
  drink,
  showCafe = false,
  showArea = false,
  showCity = false,
  action,
}: DrinkRowProps) {
  const facts = [
    STYLE_LABELS[drink.style],
    SERVING_LABELS[drink.serving],
    drink.price === null ? null : formatPrice(drink.price, drink.currency),
  ].filter((fact): fact is string => fact !== null);

  const link = (
    <Link
      href={drinkHref(drink.cafe.slug, drink.slug)}
      className={action ? cn(LINK, 'block min-w-0 flex-1') : cn(CARD, LINK, 'block')}
    >
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="min-w-0 text-lg font-bold tracking-tight break-words">{drink.name}</h3>
        <CategoryBadge category={drink.base} />
      </div>
      <p className="text-muted-foreground mt-0.5 text-sm">
        {showCafe && `${drink.cafe.name} · `}
        {showArea && drink.cafe.area && `${drink.cafe.area} · `}
        {showCity && `${cityBySlug(drink.cafe.citySlug)?.name} · `}
        {facts.join(' · ')}
      </p>
      <ScorePair scores={drink.scores} compact className="mt-3" />
    </Link>
  );
  if (!action) return link;

  return (
    <div className={cn(CARD, 'flex items-start')}>
      {link}
      <div className="shrink-0 py-4 pr-4">{action}</div>
    </div>
  );
}
