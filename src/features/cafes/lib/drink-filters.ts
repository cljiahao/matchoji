import { z } from 'zod';

import { DRINK_BASES, DRINK_STYLES } from '../schemas/drink.schema';
import { resolveCity } from './city';
import type { DrinksView } from './drink-lists';

type Query = Record<string, string | string[] | undefined>;

// Everything here comes from the address bar, so an unusable value is dropped, not refused.
const FiltersSchema = z.object({
  base: z.enum(DRINK_BASES).optional().catch(undefined),
  style: z.enum(DRINK_STYLES).optional().catch(undefined),
  area: z.string().min(1).max(80).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
});

export function readDrinkFilters(
  query: Query,
  cityCookie: string | undefined
): DrinksView & { page: number } {
  const city = resolveCity(typeof query.city === 'string' ? query.city : undefined, cityCookie);
  // An array would coerce to a number, so only single values are read at all.
  const single = Object.fromEntries(
    Object.entries(query).filter(([, value]) => typeof value === 'string')
  );
  const { base, style, area, page } = FiltersSchema.parse(single);
  return {
    city,
    ...(base && { base }),
    ...(style && { style }),
    ...(area && { area }),
    page,
  };
}
