import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { cache } from 'react';

import { Button } from '@/components/ui/button';
import { AddCafeCta } from '@/components/widgets/log-dialog';
import { TeaMap } from '@/components/widgets/tea-map';
import {
  CITY_COOKIE,
  CafeCard,
  CafeFilters,
  type CitySlug,
  CitySwitch,
  cafePins,
  cityBySlug,
  cityHref,
  listCafes,
  resolveCity,
} from '@/features/cafes';
import { createClient } from '@/integrations/supabase/server';
import { PAGE_ROUTES } from '@/lib/constants/routes';

interface CafesPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const first = (value: string | string[] | undefined) =>
  typeof value === 'string' ? value : undefined;

const loadCityCafes = cache(async (city: CitySlug) => listCafes(await createClient(), { city }));

// The city reaches the page as a cookie as well as a query, so one URL serves both cities; the
// canonical names the query form, which makes each city's list its own indexable page. Filtered
// views fold into it. A city with no café is a thin page, so it stays out of search until it has one.
export async function generateMetadata({ searchParams }: CafesPageProps): Promise<Metadata> {
  const query = await searchParams;
  const jar = await cookies();
  const city = resolveCity(first(query.city), jar.get(CITY_COOKIE)?.value);
  const cafes = await loadCityCafes(city);
  return {
    title: 'Cafés for hojicha and matcha drinks',
    description:
      'Where to drink hojicha and matcha in Singapore and Johor Bahru, rated drink by drink by trusted tasters.',
    alternates: { canonical: cityHref(PAGE_ROUTES.CAFES, city) },
    ...(cafes.length === 0 && { robots: { index: false } }),
  };
}

export default async function CafesPage({ searchParams }: CafesPageProps) {
  const query = await searchParams;
  const jar = await cookies();
  const city = resolveCity(first(query.city), jar.get(CITY_COOKIE)?.value);
  const cityName = cityBySlug(city)?.name ?? city;
  const area = first(query.area) || undefined;
  const tasterOnly = first(query.taster) === '1';

  // An unfiltered view is the list generateMetadata already read, so it shares that one query.
  const cafes =
    area || tasterOnly
      ? await listCafes(await createClient(), { city, area, tasterOnly })
      : await loadCityCafes(city);
  // The filter options come from the whole city, or a choice could not be changed or undone.
  const everyCafe = area || tasterOnly ? await loadCityCafes(city) : cafes;
  // A city with no café has nothing to filter, whatever the URL asks for.
  const noneMatch = cafes.length === 0 && everyCafe.length > 0;
  const pins = cafePins(cafes);
  const areas = [...new Set(everyCafe.flatMap((c) => (c.area ? [c.area] : [])))].sort();
  // A filter is offered only when choosing it would leave some café out.
  const areaNarrows = areas.length > 1 || everyCafe.some((c) => !c.area);
  const tasted = everyCafe.filter((c) => c.scores.tasterCount > 0).length;
  const summary = [
    `${cafes.length} ${cafes.length === 1 ? 'café' : 'cafés'} in ${cityName}`,
    area,
    tasterOnly ? 'taster-reviewed only' : undefined,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <div className="max-w-site mx-auto w-full px-6 py-10 sm:py-14">
      <h1 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
        Hojicha and matcha cafés
      </h1>
      <p className="text-muted-foreground mt-2 max-w-xl">
        Every drink rated on its own. Trusted tasters score first; the community&apos;s score sits
        beside it, never mixed in.
      </p>
      <div className="mt-6">
        <CitySwitch current={city} />
      </div>
      {everyCafe.length > 0 && (
        <div className="mt-4">
          <CafeFilters
            city={city}
            areas={areaNarrows ? areas : []}
            area={area}
            tasterOnly={tasterOnly}
            tasterNarrows={tasted > 0 && tasted < everyCafe.length}
          />
        </div>
      )}
      {/* Outside the branches below, so the same region stays mounted and its changes are read. */}
      <p role="status" aria-live="polite" className="sr-only">
        {summary}
      </p>
      {cafes.length > 0 ? (
        <div className="mt-6 space-y-6">
          {pins.length > 0 && (
            <TeaMap label={`Cafés in ${cityName}`} pins={pins} className="h-72 sm:h-96" />
          )}
          <ul className="grid gap-4 sm:grid-cols-2">
            {cafes.map((cafe) => (
              <li key={cafe.id}>
                <CafeCard cafe={cafe} />
              </li>
            ))}
          </ul>
          <div className="flex justify-center">
            <AddCafeCta />
          </div>
        </div>
      ) : (
        <div className="bg-muted mt-8 flex flex-col items-center gap-4 rounded-3xl px-6 py-16 text-center">
          <p className="text-muted-foreground">
            {noneMatch
              ? `No cafés match those filters in ${cityName}.`
              : `No cafés listed in ${cityName} yet.`}
          </p>
          {noneMatch ? (
            <Button asChild variant="outline" className="min-h-11">
              <Link href={cityHref(PAGE_ROUTES.CAFES, city)}>Clear filters</Link>
            </Button>
          ) : (
            <p className="max-w-sm text-sm">
              Know a café serving hojicha or matcha? Add it and rate its drinks to start the list.
            </p>
          )}
          <AddCafeCta />
        </div>
      )}
    </div>
  );
}
