import type { MetadataRoute } from 'next';
import { connection } from 'next/server';

import { CITIES, cityHref, drinksHref, listCafeSitemapEntries } from '@/features/cafes';
import {
  COURSES,
  GUIDES,
  RECIPES,
  courseHref,
  guideHref,
  lessonHref,
  recipeHref,
} from '@/features/learn';
import { listCatalogue } from '@/features/products';
import { createClient } from '@/integrations/supabase/server';
import { MARKETPLACE_ENABLED, SITE_URL } from '@/lib/constants/env';
import { PAGE_ROUTES } from '@/lib/constants/routes';

import { cityHasCafes, cityHasDrinks, hasTrustedTasters } from './sitemap-counts';

// The Drinks page is indexed by city, and by city and tea.
const DRINK_VIEWS = [undefined, 'hojicha', 'matcha'] as const;

// Next writes each URL into the XML as it is, where a bare & is invalid.
const xmlUrl = (path: string) => `${SITE_URL}${path}`.replaceAll('&', '&amp;');

// Catalogue teas plus the public browse, drinks and Learn pages. Read per request so builds need no database.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const supabase = await createClient();
  const [catalogue, cafeEntries, cityHasList, cityDrinkViews, hasTasters] = await Promise.all([
    listCatalogue(supabase),
    listCafeSitemapEntries(supabase),
    Promise.all(CITIES.map((city) => cityHasCafes(supabase, city.slug))),
    Promise.all(
      CITIES.map(({ slug }) =>
        Promise.all(DRINK_VIEWS.map((base) => cityHasDrinks(supabase, slug, base)))
      )
    ),
    hasTrustedTasters(supabase),
  ]);
  // Each city's home, café list and drinks are their own canonical URLs (see the pages'
  // generateMetadata). A list with nothing on it is noindex, so it stays out of here too.
  const cityPages = CITIES.flatMap((city, i) => [
    cityHref(PAGE_ROUTES.HOME, city.slug),
    ...(cityHasList[i] ? [cityHref(PAGE_ROUTES.CAFES, city.slug)] : []),
    ...DRINK_VIEWS.filter((_, view) => cityDrinkViews[i][view]).map((base) =>
      drinksHref({ city: city.slug, base })
    ),
  ]);

  const pages = [
    ...cityPages,
    PAGE_ROUTES.EXPLORE,
    PAGE_ROUTES.REGIONS,
    PAGE_ROUTES.SHOPS,
    ...(hasTasters ? [PAGE_ROUTES.TASTERS] : []),
    PAGE_ROUTES.HOW_WE_RATE,
    PAGE_ROUTES.LEARN,
    ...(MARKETPLACE_ENABLED ? [PAGE_ROUTES.SELL] : []),
    ...RECIPES.map((recipe) => recipeHref(recipe.slug)),
    ...GUIDES.map((guide) => guideHref(guide.slug)),
    ...COURSES.flatMap((course) => [
      courseHref(course.slug),
      ...course.lessons.map((lesson) => lessonHref(course.slug, lesson.slug)),
    ]),
  ].map((path) => ({ url: xmlUrl(path) }));
  const teas = catalogue.map((tea) => ({
    url: `${SITE_URL}/products/${tea.id}`,
    lastModified: tea.createdAt,
  }));
  const cafes = cafeEntries.map((entry) => ({
    url: `${SITE_URL}${entry.path}`,
    lastModified: entry.lastModified,
  }));
  return [...pages, ...teas, ...cafes];
}
