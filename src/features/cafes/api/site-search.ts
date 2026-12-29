import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/integrations/supabase/database.types';
import { selectIn } from '@/integrations/supabase/select-in';

import type { CafeListing, DrinkListing } from '../types';
import { CAFE_COLUMNS, emptyOrThrow, hydrateDrinks, withCafeScores } from './cafes-service';

type Client = SupabaseClient<Database>;

export const SEARCH_LIMIT = 20;

export interface SiteSearchResults {
  cafes: CafeListing[];
  drinks: DrinkListing[];
}

// Punctuation on its own would match most of the catalogue, so a query needs a letter or number.
export const hasSearchableText = (query: string): boolean => /[\p{L}\p{N}]/u.test(query);

// % and _ are ilike wildcards, so they are escaped to match themselves. PostgREST also reads * as
// % and offers no escape for it, so it is dropped.
const likePattern = (query: string): string =>
  `%${query.replaceAll('*', '').replace(/[\\%_]/g, '\\$&')}%`;

async function searchCafeListings(supabase: Client, pattern: string): Promise<CafeListing[]> {
  const { data, error } = await supabase
    .from('cafes')
    .select(CAFE_COLUMNS)
    .ilike('name', pattern)
    .eq('status', 'approved')
    .is('merged_into', null)
    .order('name')
    .limit(SEARCH_LIMIT);
  if (error) return emptyOrThrow(error, []);
  return withCafeScores(supabase, data);
}

async function searchDrinkListings(supabase: Client, pattern: string): Promise<DrinkListing[]> {
  // drink_ranks has one row per live drink at a listed café, so the café rule applies before the
  // limit and unlisted matches cannot crowd out listed ones.
  const { data, error } = await supabase
    .from('drink_ranks')
    .select('drink_id, cafe_id')
    .ilike('name', pattern)
    .order('name')
    .order('drink_id')
    .limit(SEARCH_LIMIT);
  if (error) return emptyOrThrow(error, []);
  // hydrateDrinks does not filter cafés, so the rule is held here too and not by the view alone.
  const { data: cafes, error: cafesError } = await selectIn(
    [...new Set(data.map((d) => d.cafe_id))],
    (batch) =>
      supabase
        .from('cafes')
        .select('id')
        .in('id', batch)
        .eq('status', 'approved')
        .is('merged_into', null)
  );
  if (cafesError) return emptyOrThrow(cafesError, []);
  const listed = new Set(cafes.map((c) => c.id));
  return hydrateDrinks(
    supabase,
    data.filter((d) => listed.has(d.cafe_id)).map((d) => d.drink_id)
  );
}

// Approved, un-merged cafés and drinks in every city whose name contains the query.
export async function searchSite(supabase: Client, query: string): Promise<SiteSearchResults> {
  if (!hasSearchableText(query)) return { cafes: [], drinks: [] };
  const pattern = likePattern(query.trim());
  const [cafes, drinks] = await Promise.all([
    searchCafeListings(supabase, pattern),
    searchDrinkListings(supabase, pattern),
  ]);
  return { cafes, drinks };
}
