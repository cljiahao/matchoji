import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/integrations/supabase/database.types';
import { selectIn } from '@/integrations/supabase/select-in';

import type { CafeListing, DrinkListing } from '../types';
import { CAFE_COLUMNS, emptyOrThrow, hydrateDrinks, withCafeScores } from './cafes-service';

type Client = SupabaseClient<Database>;

export const SEARCH_LIMIT = 20;
// Read more drinks than are shown, since some are dropped for sitting in an unlisted café.
const DRINK_CANDIDATE_LIMIT = SEARCH_LIMIT * 2;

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
  const { data, error } = await supabase
    .from('drinks')
    .select('id, cafe_id')
    .ilike('name', pattern)
    .eq('status', 'approved')
    .is('merged_into', null)
    .order('name')
    .limit(DRINK_CANDIDATE_LIMIT);
  if (error) return emptyOrThrow(error, []);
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
    data
      .filter((d) => listed.has(d.cafe_id))
      .slice(0, SEARCH_LIMIT)
      .map((d) => d.id)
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
