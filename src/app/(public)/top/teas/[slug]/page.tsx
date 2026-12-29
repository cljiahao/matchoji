import { notFound, permanentRedirect } from 'next/navigation';

import { regionSlug } from '@/features/discovery';
import { discoverHref, listRegions } from '@/features/products';
import { createClient } from '@/integrations/supabase/server';

interface RetiredTeaListProps {
  params: Promise<{ slug: string }>;
}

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

// The tea lists are retired. A list only showed once enough teas were rated, so the redirect goes
// by the slug alone and an old link keeps working whatever today's ratings are.
export default async function RetiredTeaListPage({ params }: RetiredTeaListProps) {
  const { slug } = await params;
  const target = FIXED_LISTS.get(slug) ?? (await regionTarget(slug));
  if (!target) notFound();
  permanentRedirect(target);
}
