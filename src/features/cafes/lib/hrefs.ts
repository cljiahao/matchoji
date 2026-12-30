import { drinkHref } from '@/features/reviews';

import type { CitySlug } from '../types';

// Re-exported so there is one drinkHref: reviews owns it because it cannot import cafes.
export { drinkHref };

export const cafeHref = (slug: string): string => `/cafes/${slug}`;

// The page for one city. The city is a cookie as well as a query, so the same path serves either;
// canonicals and the sitemap name the query form so each city's page is its own indexable URL.
export const cityHref = (path: string, city: CitySlug): string => `${path}?city=${city}`;

interface DirectionsTarget {
  name: string;
  lat?: number | null;
  lng?: number | null;
  address?: string | null;
  area?: string | null;
  cityName?: string;
}

// Coordinates when known; otherwise enough words for Maps to find the café.
export function directionsHref({ name, lat, lng, address, area, cityName }: DirectionsTarget) {
  const query =
    lat != null && lng != null
      ? `${lat},${lng}`
      : [name, ...(address ? [address] : [area, cityName])].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}
