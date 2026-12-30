import type { SupabaseClient } from '@supabase/supabase-js';

import {
  CitySlugSchema,
  hydrateDrinks,
  type CitySlug,
  type LocatedDrinkListing,
} from '@/features/cafes';
import type { Database } from '@/integrations/supabase/database.types';
import { isMissingTable } from '@/integrations/supabase/missing-table';
import { selectIn } from '@/integrations/supabase/select-in';

type Client = SupabaseClient<Database>;

// Migrations are applied by hand, so until this table exists nothing is saved yet.
async function savedIds(supabase: Client, userId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from('drink_wishlist')
    .select('drink_id')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .order('drink_id');
  if (error) {
    if (isMissingTable(error)) return [];
    throw error;
  }
  return data.map((r) => r.drink_id);
}

export const listSavedDrinkIds = savedIds;

export interface ListSavedDrinksOptions {
  city?: CitySlug;
}

// Newest saved first. drink_ranks holds exactly the drinks that are still listed, so a saved
// drink that was since rejected, or whose café was, is left out.
export async function listSavedDrinks(
  supabase: Client,
  userId: string,
  { city }: ListSavedDrinksOptions = {}
): Promise<LocatedDrinkListing[]> {
  const wanted = CitySlugSchema.optional().parse(city);
  const ids = await savedIds(supabase, userId);
  const { data, error } = await selectIn(ids, (batch) => {
    const query = supabase.from('drink_ranks').select('drink_id').in('drink_id', batch);
    return wanted ? query.eq('city_slug', wanted) : query;
  });
  if (error) {
    if (isMissingTable(error)) return [];
    throw error;
  }
  const listed = new Set(data.map((r) => r.drink_id));
  return hydrateDrinks(
    supabase,
    ids.filter((id) => listed.has(id))
  );
}

export async function addSavedDrink(supabase: Client, userId: string, drinkId: string) {
  // A double tap or a second tab must not error on the primary key.
  const { error } = await supabase
    .from('drink_wishlist')
    .upsert(
      { user_id: userId, drink_id: drinkId },
      { onConflict: 'user_id,drink_id', ignoreDuplicates: true }
    );
  if (error) throw error;
}

export async function removeSavedDrink(supabase: Client, userId: string, drinkId: string) {
  const { error } = await supabase
    .from('drink_wishlist')
    .delete()
    .eq('user_id', userId)
    .eq('drink_id', drinkId);
  if (error) throw error;
}
