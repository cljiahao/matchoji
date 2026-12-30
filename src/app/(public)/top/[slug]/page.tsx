import { notFound, permanentRedirect } from 'next/navigation';

import { drinksHref, parseDrinkListSlug, retiredDrinkListKey } from '@/features/cafes';

import { retiredTeaListHref } from '../retired-tea-list';

// Retired addresses only. /top/<slug> named a drink list, and before drinks a tea list; both kinds
// of posted link go straight to the page that shows the same things, by the slug alone.
export default async function RetiredTopListPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const drinks = parseDrinkListSlug(slug) ?? retiredDrinkListKey(slug);
  if (drinks) permanentRedirect(drinksHref(drinks));
  const target = await retiredTeaListHref(slug);
  if (!target) notFound();
  permanentRedirect(target);
}
