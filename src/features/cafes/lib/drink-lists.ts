import type { DrinkBase, DrinkStyle } from '@/integrations/supabase/database.types';
import { PAGE_ROUTES } from '@/lib/constants/routes';

import type { CitySlug } from '../types';
import { CITIES, cityBySlug } from './city';

// The lists that had /top addresses: "Other" has no shared meaning across cafés, so it never had one.
const LIST_STYLES: readonly DrinkStyle[] = ['latte', 'straight', 'float'];
const LIST_BASES: readonly DrinkBase[] = ['hojicha', 'matcha'];

export interface DrinkListKey {
  city: CitySlug;
  base: DrinkBase;
  style: DrinkStyle;
}

// e.g. singapore-hojicha-latte
export const drinkListSlug = ({ city, base, style }: DrinkListKey): string =>
  `${city}-${base}-${style}`;

const ALL_DRINK_LISTS: readonly DrinkListKey[] = CITIES.flatMap((city) =>
  LIST_BASES.flatMap((base) => LIST_STYLES.map((style) => ({ city: city.slug, base, style })))
);

// A slug that is not one of the known lists is not trusted: it may be an old tea-list slug.
export function parseDrinkListSlug(slug: string): DrinkListKey | undefined {
  return ALL_DRINK_LISTS.find((key) => drinkListSlug(key) === slug);
}

// Iced lattes had lists of their own until serving alone carried temperature; a posted link to
// one belongs with the lattes.
export function retiredDrinkListKey(slug: string): DrinkListKey | undefined {
  return ALL_DRINK_LISTS.find(
    (key) => key.style === 'latte' && `${key.city}-${key.base}-iced-latte` === slug
  );
}

export interface DrinksView {
  city: CitySlug;
  base?: DrinkBase;
  style?: DrinkStyle;
  area?: string;
  page?: number;
}

// The Drinks page keeps its filters in the query, so any filtered list can be shared.
export function drinksHref({ city, base, style, area, page = 1 }: DrinksView): string {
  const query = new URLSearchParams({ city });
  if (base) query.set('base', base);
  if (style) query.set('style', style);
  if (area) query.set('area', area);
  if (page > 1) query.set('page', String(page));
  return `${PAGE_ROUTES.DRINKS}?${query}`;
}

// A straight drink has no plural, so it reads "straight hojicha".
const PHRASE: Record<DrinkStyle, (tea: string) => string> = {
  latte: (tea) => `${tea} lattes`,
  straight: (tea) => `straight ${tea}`,
  float: (tea) => `${tea} floats`,
  other: (tea) => `other ${tea} drinks`,
};

// Never "Top": the list shows unrated drinks too.
export function drinksTitle({ city, base, style, area }: DrinksView): string {
  const tea = base ?? 'hojicha and matcha';
  const drinks = style ? PHRASE[style](tea) : `${tea} drinks`;
  const cityName = cityBySlug(city)?.name ?? city;
  const place = area ? `${area}, ${cityName}` : cityName;
  return `${drinks[0].toUpperCase()}${drinks.slice(1)} in ${place}`;
}

export const topTeasHref = (): string => '/top/teas';
