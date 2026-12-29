import { cafeHref, drinkHref } from '@/features/cafes';

import type { PublishedPage } from '../types';

export const cafePage = (label: string, slug: string): PublishedPage => ({
  label,
  path: cafeHref(slug),
  sharePath: `/c/${slug}`,
});

export const drinkPage = (label: string, cafeSlug: string, slug: string): PublishedPage => {
  const path = drinkHref(cafeSlug, slug);
  return { label, path, sharePath: path };
};
