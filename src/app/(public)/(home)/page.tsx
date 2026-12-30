import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { connection } from 'next/server';

import {
  CITY_COOKIE,
  CitySwitch,
  RateFromList,
  VerdictCard,
  cityBySlug,
  cityHref,
  countDrinks,
  listHomeLattes,
  listLatestTasterDrinkReviews,
  resolveCity,
  type LocatedDrinkListing,
} from '@/features/cafes';
import { listSavedDrinks } from '@/features/journal';
import { listProducts } from '@/features/products';
import { TastingFeed, loadFeed } from '@/features/social';
import { createClient } from '@/integrations/supabase/server';
import { PAGE_ROUTES } from '@/lib/constants/routes';
import { SITE_DESCRIPTION, SITE_TAGLINE } from '@/lib/constants/site';
import { logError } from '@/lib/errors/error-log-handler';

import { BaseTiles } from './base-tiles';
import { LatteList } from './latte-list';
import { LogDrinkButton } from './log-drink-button';
import { SavedToTry } from './saved-to-try';

const SAVED_SIZE = 4;

interface HomeProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const first = (value: string | string[] | undefined) =>
  typeof value === 'string' ? value : undefined;

// The city reaches the page as a cookie as well as a query, so one URL serves both cities; the
// canonical names the query form, which makes each city's home its own indexable page.
export async function generateMetadata({ searchParams }: HomeProps): Promise<Metadata> {
  const query = await searchParams;
  const jar = await cookies();
  const city = resolveCity(first(query.city), jar.get(CITY_COOKIE)?.value);
  return {
    title: { absolute: `Matchoji · ${SITE_TAGLINE}` },
    description: SITE_DESCRIPTION,
    alternates: { canonical: cityHref(PAGE_ROUTES.HOME, city) },
    openGraph: { title: SITE_TAGLINE, description: SITE_DESCRIPTION, url: cityHref('/', city) },
  };
}

// For the sections the page can do without: a failed read hides that one and is logged.
async function optional<T>(label: string, read: Promise<T>, fallback: T): Promise<T> {
  try {
    return await read;
  } catch (error) {
    logError(label, error);
    return fallback;
  }
}

export default async function Home({ searchParams }: HomeProps) {
  // Ratings are live, so the page renders per request. Without this Next may prerender it at
  // build time, and a build without Supabase env vars (CI, Vercel Preview) fails in supabaseEnv().
  await connection();
  const query = await searchParams;
  const jar = await cookies();
  const city = resolveCity(first(query.city), jar.get(CITY_COOKIE)?.value);
  const cityName = cityBySlug(city)?.name ?? city;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [hojichaCount, matchaCount, saved, verdicts, hojicha, matcha, feed, teas] =
    await Promise.all([
      countDrinks(supabase, { city, base: 'hojicha' }),
      countDrinks(supabase, { city, base: 'matcha' }),
      user
        ? optional<LocatedDrinkListing[]>(
            'home.saved-drinks',
            listSavedDrinks(supabase, user.id, { city }),
            []
          )
        : [],
      optional('home.verdict', listLatestTasterDrinkReviews(supabase, { city, limit: 1 }), []),
      listHomeLattes(supabase, { city, base: 'hojicha' }),
      listHomeLattes(supabase, { city, base: 'matcha' }),
      user ? optional('home.feed', loadFeed(supabase), []) : [],
      // Null when unknown: the strip then links to Teas without a figure.
      optional<number | null>(
        'home.tea-count',
        listProducts(supabase, { sort: 'newest' }, { limit: 1 }).then((page) => page.total),
        null
      ),
    ]);
  const verdict = verdicts.at(0);
  const hasDrinks = hojichaCount + matchaCount > 0;
  const teaNoun = teas === 1 ? 'tea' : 'teas';

  return (
    <>
      <section className="max-w-site mx-auto w-full px-6 pt-12 pb-4 text-center sm:pt-20 sm:pb-10">
        <h1 className="mx-auto max-w-3xl text-4xl font-bold tracking-tight text-balance sm:text-6xl">
          {user ? 'What are you drinking next?' : 'Find a hojicha or matcha worth the trip'}
        </h1>
        {!user && (
          <p className="text-muted-foreground mx-auto mt-4 max-w-md text-lg text-balance">
            Drinks at real cafés in Singapore and JB, judged one by one.
          </p>
        )}
        <div className="mt-8 flex justify-center">
          <CitySwitch current={city} />
        </div>
      </section>

      <div className="max-w-site mx-auto w-full space-y-14 px-6 pt-6 pb-16 sm:pb-24">
        {hasDrinks ? (
          <BaseTiles city={city} counts={{ hojicha: hojichaCount, matcha: matchaCount }} />
        ) : (
          <div className="bg-muted flex-center flex-col gap-4 rounded-3xl px-6 py-16 text-center">
            <p className="text-muted-foreground">No drinks listed in {cityName} yet.</p>
            <LogDrinkButton />
          </div>
        )}

        {/* Mounted however many are saved, so rating the last one keeps its confirmation. */}
        {user && (
          <RateFromList>
            <SavedToTry drinks={saved.slice(0, SAVED_SIZE)} />
          </RateFromList>
        )}

        {verdict && (
          <section aria-labelledby="latest-verdict" className="max-w-2xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-x-4">
              <h2 id="latest-verdict" className="text-2xl font-bold tracking-tight">
                Latest verdict
              </h2>
              <Link
                href={PAGE_ROUTES.TASTERS}
                className="text-brand inline-flex min-h-11 items-center text-sm font-semibold hover:underline"
              >
                Meet the tasters
              </Link>
            </div>
            <VerdictCard entry={verdict} />
          </section>
        )}

        {(hojicha.length > 0 || matcha.length > 0) && (
          <div className="grid items-start gap-14 md:grid-cols-2 md:gap-6">
            {hojicha.length > 0 && <LatteList city={city} base="hojicha" drinks={hojicha} />}
            {matcha.length > 0 && <LatteList city={city} base="matcha" drinks={matcha} />}
          </div>
        )}

        {feed.length > 0 && (
          <section aria-labelledby="feed" className="space-y-4">
            <h2 id="feed" className="text-2xl font-bold tracking-tight">
              From people you follow
            </h2>
            <TastingFeed tastings={feed} />
          </section>
        )}

        <section
          aria-labelledby="at-home"
          className="bg-muted flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-3xl px-6 py-6"
        >
          <h2 id="at-home" className="text-2xl font-bold tracking-tight">
            Make it at home
          </h2>
          <Link
            href={PAGE_ROUTES.EXPLORE}
            className="text-brand inline-flex min-h-11 items-center font-semibold hover:underline"
          >
            {teas ? `Browse ${teas} ${teaNoun}` : 'Browse teas'}
          </Link>
        </section>
      </div>
    </>
  );
}
