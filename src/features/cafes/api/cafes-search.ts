import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';

import type { Database } from '@/integrations/supabase/database.types';
import { isMissingTable } from '@/integrations/supabase/missing-table';
import { mergeSpellings, spellingVariants } from '@/lib/utils/tea-spelling';

import { CitySlugSchema, DEFAULT_CITY } from '../lib/city';
import type { Cafe, CitySlug, Drink, FlowDrink } from '../types';
import { CAFE_COLUMNS, DRINK_COLUMNS, toCafe, toDrink } from './cafes-service';

type Client = SupabaseClient<Database>;

const LIMIT = 8;

const searchTermSchema = z.string().trim().max(80);

// % and _ are ilike wildcards, PostgREST reads * as %, and , ( ) are its filter syntax; none
// belongs in a name search.
function likePattern(query: string): string {
  return `%${query.replace(/[%_*\\,()]/g, ' ').trim()}%`;
}

// Approved cafés plus the searcher's own pending ones (RLS hides everyone else's), so a person
// can pick the café they just added. Merged duplicates are skipped: their survivor is listed.
// The chosen city is read on its own so that a long list elsewhere cannot push it off the end.
export async function searchCafes(
  supabase: Client,
  rawQuery: string,
  city: CitySlug = DEFAULT_CITY
): Promise<Cafe[]> {
  const query = searchTermSchema.parse(rawQuery);
  if (!query) return [];
  const chosen = CitySlugSchema.parse(city);
  const matching = (term: string) =>
    supabase
      .from('cafes')
      .select(CAFE_COLUMNS)
      .ilike('name', likePattern(term))
      .in('status', ['approved', 'pending'])
      .is('merged_into', null)
      .order('name')
      .limit(LIMIT);
  const terms = spellingVariants(query);
  const inCity = async (narrow: (term: string) => ReturnType<typeof matching>) => {
    const lists = await Promise.all(
      terms.map(async (term) => {
        const { data, error } = await narrow(term);
        if (!error) return data;
        if (isMissingTable(error)) return [];
        throw error;
      })
    );
    return mergeSpellings(lists, (row) => row.id, LIMIT);
  };
  const results = await Promise.all([
    inCity((term) => matching(term).eq('city_slug', chosen)),
    inCity((term) => matching(term).neq('city_slug', chosen)),
  ]);
  return results.flat().slice(0, LIMIT).map(toCafe);
}

// A café's drinks, narrowed by what has been typed so far. An empty query lists the first few.
export async function searchDrinks(
  supabase: Client,
  cafeId: string,
  rawQuery: string
): Promise<Drink[]> {
  const query = searchTermSchema.parse(rawQuery);
  const lists = await Promise.all(
    spellingVariants(query).map(async (term) => {
      let request = supabase
        .from('drinks')
        .select(DRINK_COLUMNS)
        .eq('cafe_id', cafeId)
        .in('status', ['approved', 'pending'])
        .is('merged_into', null);
      if (term) request = request.ilike('name', likePattern(term));
      const { data, error } = await request.order('name').limit(LIMIT);
      if (!error) return data;
      if (isMissingTable(error)) return [];
      throw error;
    })
  );
  return mergeSpellings(lists, (row) => row.id, LIMIT).map(toDrink);
}

// Whether the signed-in person holds the trusted-taster badge. It decides which fields the
// rating form asks for; the database makes the real call when the review is saved. A read
// failure throws rather than guessing false, so a real taster is never handed the community form.
export async function loadIsTrustedTaster(supabase: Client, userId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('public_profiles')
    .select('is_trusted_taster')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  return data?.is_trusted_taster ?? false;
}

// A café or drink named in a link. Anything this person cannot rate at is simply not found.
export async function findCafeBySlug(supabase: Client, slug: string): Promise<Cafe | null> {
  const { data, error } = await supabase
    .from('cafes')
    .select(CAFE_COLUMNS)
    .eq('slug', slug)
    .in('status', ['approved', 'pending'])
    .is('merged_into', null)
    .maybeSingle();
  if (error) throw error;
  return data ? toCafe(data) : null;
}

export async function findDrinkBySlugs(
  supabase: Client,
  cafeSlug: string,
  drinkSlug: string
): Promise<FlowDrink | null> {
  const cafe = await findCafeBySlug(supabase, cafeSlug);
  if (!cafe) return null;
  const { data, error } = await supabase
    .from('drinks')
    .select(DRINK_COLUMNS)
    .eq('cafe_id', cafe.id)
    .eq('slug', drinkSlug)
    .in('status', ['approved', 'pending'])
    .is('merged_into', null)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const { slug, name, area, citySlug } = cafe;
  return { ...toDrink(data), cafe: { slug, name, area, citySlug } };
}

// added_by is not granted to readers, so "did I add this" is asked of the viewer's own lists.
export async function isMyCafe(supabase: Client, id: string): Promise<boolean> {
  const { data, error } = await supabase.from('my_cafes').select('id').eq('id', id).maybeSingle();
  if (error) throw error;
  return data !== null;
}

export async function isMyDrink(supabase: Client, id: string): Promise<boolean> {
  const { data, error } = await supabase.from('my_drinks').select('id').eq('id', id).maybeSingle();
  if (error) throw error;
  return data !== null;
}
