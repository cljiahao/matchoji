import { Plus } from 'lucide-react';
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { cache } from 'react';

import { Button } from '@/components/ui/button';
import { LogDialog } from '@/components/widgets/log-dialog';
import {
  CITY_COOKIE,
  CitySwitch,
  DRINKS_PAGE_SIZE,
  DrinkFilters,
  DrinkRow,
  cityBySlug,
  drinksHref,
  drinksTitle,
  listDrinkFilterOptions,
  listDrinksPage,
  readDrinkFilters,
  type CitySlug,
  type DrinksView,
} from '@/features/cafes';
import { SaveDrinkButton } from '@/features/journal';
import { createClient } from '@/integrations/supabase/server';

interface DrinksPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

// One read per request, shared by the page and its metadata. Primitive arguments so React's cache
// can key on them.
const loadDrinks = cache(
  async (
    city: CitySlug,
    base: DrinksView['base'],
    style: DrinksView['style'],
    area: string | undefined,
    page: number
  ) => {
    const supabase = await createClient();
    const options = await listDrinkFilterOptions(supabase, { city, base });
    // Whatever the tea, so an empty city and an area that does not exist can be told apart from a
    // combination that happens to have no drinks.
    const inCity = base ? await listDrinkFilterOptions(supabase, { city }) : options;
    const knownArea = area && inCity.areas.includes(area) ? area : undefined;
    const list = await listDrinksPage(supabase, { city, base, style, area: knownArea, page });
    return { ...list, options, area: knownArea, cityHasDrinks: inCity.styles.length > 0 };
  }
);

async function load(searchParams: DrinksPageProps['searchParams']) {
  const jar = await cookies();
  const filters = readDrinkFilters(await searchParams, jar.get(CITY_COOKIE)?.value);
  const { city, base, style, area, page } = filters;
  const list = await loadDrinks(city, base, style, area, page);
  return { view: { ...filters, area: list.area }, list };
}

export async function generateMetadata({ searchParams }: DrinksPageProps): Promise<Metadata> {
  const { view, list } = await load(searchParams);
  const title = drinksTitle(view);
  return {
    title: view.page > 1 ? `${title}, page ${view.page}` : title,
    description: `${title}: which café serves each one, with prices and scores where known.`,
    alternates: { canonical: drinksHref({ city: view.city, base: view.base }) },
    // A combination with no drinks, or a page past the last, is a thin page.
    ...((list.total === 0 || view.page > list.pageCount) && { robots: { index: false } }),
  };
}

const PANEL = 'bg-muted mt-8 flex flex-col items-center gap-4 rounded-3xl px-6 py-16 text-center';

type Loaded = Awaited<ReturnType<typeof load>>;

function Results({ view, list }: Loaded) {
  const { city, page } = view;
  const { drinks, total, pageCount, cityHasDrinks } = list;

  if (!cityHasDrinks) {
    return (
      <div className={PANEL}>
        <p className="text-muted-foreground">
          No drinks listed in {cityBySlug(city)?.name ?? city} yet.
        </p>
        <LogDialog
          trigger={
            <Button className="min-h-11">
              <Plus aria-hidden="true" />
              Rate a drink
            </Button>
          }
        />
      </div>
    );
  }
  if (total === 0) {
    return (
      <div className={PANEL}>
        <p className="text-muted-foreground">No drinks match these filters.</p>
        <Button asChild variant="outline" className="min-h-11">
          <Link href={drinksHref({ city })}>Clear filters</Link>
        </Button>
      </div>
    );
  }
  // A stale or hand-typed page number. A redirect would answer 200 under the loading state, so
  // the page says so and links back.
  if (page > pageCount) {
    return (
      <div className={PANEL}>
        <p className="text-muted-foreground">There is no page {page}.</p>
        <Button asChild variant="outline" className="min-h-11">
          <Link href={drinksHref({ ...view, page: pageCount })}>Go to page {pageCount}</Link>
        </Button>
      </div>
    );
  }

  const offset = (page - 1) * DRINKS_PAGE_SIZE;
  // Unranked rows keep the number's column only where some row on the page has a number.
  const anyRanked = drinks.some((d) => d.qualifies);
  return (
    <>
      <h2 className="sr-only">Results</h2>
      <ul aria-label="Drinks" className="mt-6 space-y-3">
        {drinks.map((drink, i) => (
          <li key={drink.id} className="flex items-start gap-2 sm:gap-4">
            {anyRanked && (
              <span className="text-muted-foreground w-7 shrink-0 pt-5 text-right text-lg font-bold tabular-nums">
                {drink.qualifies && (
                  <>
                    <span className="sr-only">Rank </span>
                    {offset + i + 1}
                  </>
                )}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <DrinkRow
                drink={drink}
                showCafe
                showArea
                action={<SaveDrinkButton drinkId={drink.id} compact />}
              />
            </div>
          </li>
        ))}
      </ul>
      {pageCount > 1 && (
        <>
          <p className="text-muted-foreground mt-6 text-center text-sm">
            Showing {offset + 1}–{offset + drinks.length} of {total}
          </p>
          <nav
            aria-label="Pages"
            className="mt-2 flex items-center justify-between text-sm font-semibold"
          >
            {page > 1 ? (
              <Link
                href={drinksHref({ ...view, page: page - 1 })}
                rel="prev"
                className="text-brand inline-flex min-h-11 min-w-11 items-center justify-center hover:underline"
              >
                Previous
              </Link>
            ) : (
              <span />
            )}
            <span className="text-muted-foreground font-normal">
              Page {page} of {pageCount}
            </span>
            {page < pageCount ? (
              <Link
                href={drinksHref({ ...view, page: page + 1 })}
                rel="next"
                className="text-brand inline-flex min-h-11 min-w-11 items-center justify-center hover:underline"
              >
                Next
              </Link>
            ) : (
              <span />
            )}
          </nav>
        </>
      )}
    </>
  );
}

export default async function DrinksPage({ searchParams }: DrinksPageProps) {
  const { view, list } = await load(searchParams);
  const { city, base, style, area } = view;
  const { total, options, cityHasDrinks } = list;

  return (
    <div className="max-w-site mx-auto w-full px-6 py-10 sm:py-14">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Drinks</h1>
      <p className="text-muted-foreground mt-2 max-w-xl">
        Hojicha and matcha at real cafés, judged one by one. Taster and community scores are never
        mixed.
      </p>
      <div className="mt-6">
        <CitySwitch current={city} keep={{ base, style }} />
      </div>
      {cityHasDrinks && (
        <div className="mt-4">
          <DrinkFilters
            city={city}
            base={base}
            style={style}
            area={area}
            styles={options.styles}
            areas={options.areas}
          />
        </div>
      )}
      {/* Outside the branches below, so the same region stays mounted and its changes are read. */}
      <p role="status" aria-live="polite" className="sr-only">
        {`${total} ${total === 1 ? 'drink' : 'drinks'}: ${drinksTitle(view)}`}
      </p>

      <Results view={view} list={list} />
    </div>
  );
}
