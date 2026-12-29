import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { connection } from 'next/server';
import { cache } from 'react';

import {
  CITY_COOKIE,
  CitySwitch,
  DrinkRow,
  cityBySlug,
  cityHref,
  listTopDrinkLists,
  listTopDrinks,
  resolveCity,
  topTeasHref,
  type CitySlug,
} from '@/features/cafes';
import { createClient } from '@/integrations/supabase/server';
import { PAGE_ROUTES } from '@/lib/constants/routes';

import { LogDrinkButton } from '../(home)/log-drink-button';

const TOP_BASES = ['hojicha', 'matcha'] as const;
const ALL_STYLES_SIZE = 20;

// One read per request, shared by the page and its metadata.
const loadLists = cache(async () => listTopDrinkLists(await createClient()));

// The ranking home previews. The style lists below leave out drinks of style "other", so this is
// what decides whether the city has anything ranked.
const loadRankings = cache(async (city: CitySlug) => {
  const supabase = await createClient();
  const rankings = await Promise.all(
    TOP_BASES.map(async (base) => ({
      base,
      drinks: await listTopDrinks(supabase, { city, base, limit: ALL_STYLES_SIZE }),
    }))
  );
  return rankings.filter(({ drinks }) => drinks.length > 0);
});

interface TopIndexProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

// The same rule as home: ?city=, then the cookie, then the default.
async function chosenCity(searchParams: TopIndexProps['searchParams']) {
  const { city } = await searchParams;
  const jar = await cookies();
  return resolveCity(typeof city === 'string' ? city : undefined, jar.get(CITY_COOKIE)?.value);
}

export async function generateMetadata({ searchParams }: TopIndexProps): Promise<Metadata> {
  await connection();
  const city = await chosenCity(searchParams);
  const ranked = await loadRankings(city);
  return {
    title: 'Top hojicha and matcha drinks',
    description:
      'The best-rated hojicha and matcha drinks in Singapore and Johor Bahru, ranked by trusted tasters first.',
    alternates: { canonical: cityHref(PAGE_ROUTES.TOP, city) },
    // A city with nothing ranked is a thin page; keep it out of search until there is.
    ...(ranked.length === 0 && { robots: { index: false } }),
  };
}

export default async function TopIndexPage({ searchParams }: TopIndexProps) {
  // Lists are live ratings; see the home page for why this opts out of prerendering.
  await connection();
  const city = await chosenCity(searchParams);
  const cityName = cityBySlug(city)?.name ?? city;
  const [ranked, allLists] = await Promise.all([loadRankings(city), loadLists()]);
  const lists = allLists.filter((list) => list.city === city);

  return (
    <div className="max-w-site mx-auto w-full px-6 py-10 sm:py-14">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Top drinks</h1>
      <p className="text-muted-foreground mt-2 max-w-xl">
        Ranked by trusted tasters first, then by the community. A drink needs a taster review or
        three community reviews to appear. Taster and community scores are never mixed.
      </p>
      <div className="mt-6">
        <CitySwitch current={city} />
      </div>

      {ranked.length === 0 && (
        <div className="bg-muted mt-8 flex flex-col items-center gap-4 rounded-3xl px-6 py-16 text-center">
          <p className="text-muted-foreground max-w-md">
            No top drinks in {cityName} yet. Lists appear once a drink has a taster review or three
            community reviews.
          </p>
          <LogDrinkButton />
        </div>
      )}

      {ranked.map(({ base, drinks }) => (
        <section key={base} aria-labelledby={`top-${base}`} className="mt-10">
          {/* Home links here; the margin keeps the heading clear of the sticky header. */}
          <h2 id={`top-${base}`} className="scroll-mt-24 text-2xl font-bold tracking-tight">
            Top {base} drinks in {cityName}
          </h2>
          <ol className="mt-4 grid gap-4 md:grid-cols-2">
            {drinks.map((drink) => (
              <li key={drink.id}>
                <DrinkRow drink={drink} showCafe />
              </li>
            ))}
          </ol>
        </section>
      ))}

      {lists.length > 0 && (
        <section aria-labelledby="top-city" className="mt-14">
          <h2 id="top-city" className="text-2xl font-bold tracking-tight">
            By style in {cityName}
          </h2>
          <ul className="mt-4 grid gap-6 md:grid-cols-2">
            {lists.map((list) => (
              <li key={list.slug} className="space-y-3">
                <h3 className="text-lg font-bold tracking-tight">
                  <Link href={`/top/${list.slug}`} className="hover:underline">
                    {list.title}
                  </Link>
                </h3>
                <ol className="space-y-3">
                  {list.drinks.map((drink) => (
                    <li key={drink.id}>
                      <DrinkRow drink={drink} showCafe />
                    </li>
                  ))}
                </ol>
                {list.count > list.drinks.length && (
                  <Link
                    href={`/top/${list.slug}`}
                    className="text-brand inline-block py-2 text-sm font-semibold hover:underline"
                  >
                    See all {list.count}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="top-at-home" className="mt-14">
        <h2 id="top-at-home" className="text-2xl font-bold tracking-tight">
          At home
        </h2>
        <p className="text-muted-foreground mt-2 max-w-xl">
          Rankings of packaged matcha and hojicha you brew yourself.
        </p>
        <Link
          href={topTeasHref()}
          className="text-brand mt-3 inline-block py-2 text-sm font-semibold hover:underline"
        >
          Top teas to brew at home
        </Link>
      </section>
    </div>
  );
}
