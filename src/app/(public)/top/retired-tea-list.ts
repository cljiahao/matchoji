import { regionSlug } from '@/features/discovery';
import { discoverHref, listRegions } from '@/features/products';
import { createClient } from '@/integrations/supabase/server';

const matcha = { category: 'matcha' } as const;
const hojicha = { category: 'hojicha' } as const;

// Every fixed tea list there was, with the Explore filter that shows the same teas. A Map, so a
// slug such as "constructor" finds nothing.
const FIXED_LISTS = new Map([
  ['matcha', discoverHref({ sort: 'top' }, matcha)],
  ['hojicha', discoverHref({ sort: 'top' }, hojicha)],
  ['best-value-matcha', discoverHref({ sort: 'bestvalue' }, matcha)],
  ['best-value-hojicha', discoverHref({ sort: 'bestvalue' }, hojicha)],
]);

async function regionTarget(slug: string): Promise<string | null> {
  if (!slug.startsWith('from-')) return null;
  const regions = await listRegions(await createClient());
  const region = regions.find(({ name }) => regionSlug(name) === slug);
  return region ? discoverHref({ sort: 'top' }, { regionId: region.id }) : null;
}

// Where an old tea-list slug lives now, or null if it never named one. A list only showed once
// enough teas were rated, so this goes by the slug alone and an old link keeps working whatever
// today's ratings are.
export async function retiredTeaListHref(slug: string): Promise<string | null> {
  return FIXED_LISTS.get(slug) ?? regionTarget(slug);
}
