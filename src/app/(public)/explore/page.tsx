import type { Metadata } from 'next';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { TeaSectionLinks } from '@/components/widgets';
import { LogDialog } from '@/components/widgets/log-dialog';
import { WantToTryButton } from '@/features/journal';
import {
  CATEGORY_STYLES,
  ExploreFilters,
  ExploreSort,
  FilterDisclosure,
  PAGE_SIZE,
  ProductRow,
  SearchPill,
  ValueBadge,
  discoverProgress,
  listCatalogue,
  listGradeOptions,
  listProducts,
  listRegions,
  parseDiscoverParams,
  valueScoresFor,
  type DiscoverFilters,
} from '@/features/products';
import { MatchBadge, loadMatches } from '@/features/taste';
import { createClient } from '@/integrations/supabase/server';
import { PAGE_ROUTES } from '@/lib/constants/routes';

const MATCH_POOL = 500;

export const metadata: Metadata = {
  title: 'Teas',
  description: 'Browse and filter matcha and hojicha by rating, region, grade and value.',
};

function activeFilterCount({ category, regionId, grade, minRating }: DiscoverFilters): number {
  return [category, regionId, grade, minRating].filter(Boolean).length;
}

function noMatchMessage(filters: DiscoverFilters): string {
  if (filters.q) return `No teas match “${filters.q}”.`;
  if (filters.grade || filters.minRating) return 'No teas match these filters.';
  return 'No teas from this region yet.';
}

interface ExplorePageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function ExplorePage({ searchParams }: ExplorePageProps) {
  const filters = parseDiscoverParams(await searchParams);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  // "Best match" ranks by a score computed per taster, so it reads the matching teas (up to
  // MATCH_POOL, ample for this catalogue) and trims in memory; every other sort pages in SQL.
  const byMatch = filters.sort === 'match' && user !== null;
  // "Best value" likewise ranks by a score relative to each tea's whole category, so it
  // trims in memory too.
  const byValue = filters.sort === 'bestvalue';
  const pooled = byMatch || byValue;
  const shown = filters.shown ?? PAGE_SIZE;

  // Regions only feed the filter; losing them hides the rail section, not the results.
  // Value is judged against the whole catalogue, not the filtered list; losing it only hides
  // the badges.
  const [listing, grades, regions, catalogue] = await Promise.all([
    pooled
      ? listProducts(supabase, { ...filters, sort: 'top' }, { limit: MATCH_POOL })
      : listProducts(supabase, filters),
    listGradeOptions(supabase, filters),
    listRegions(supabase).catch(() => []),
    listCatalogue(supabase).catch(() => []),
  ]);
  const values = valueScoresFor(catalogue);
  const taste = user
    ? await loadMatches(
        supabase,
        user.id,
        listing.products.map((p) => p.id)
      )
    : null;
  const scoreOf = (id: string) => taste?.matches.get(id)?.score ?? -1;
  const valueOf = (id: string) => values.get(id)?.score ?? -2;
  let products = listing.products;
  if (byMatch) products = [...products].sort((a, b) => scoreOf(b.id) - scoreOf(a.id));
  else if (byValue) products = [...products].sort((a, b) => valueOf(b.id) - valueOf(a.id));
  if (pooled) products = products.slice(0, shown);
  const total = pooled ? listing.products.length : listing.total;
  const { countLabel, moreHref } = discoverProgress(filters, products.length, total);

  // Any narrowing that leaves nothing is "no match", not an empty catalogue.
  const narrowed = Boolean(filters.q || filters.regionId || filters.grade || filters.minRating);
  const teaName = filters.category ? CATEGORY_STYLES[filters.category].label : 'Teas';
  let heading = filters.category ? `${teaName} teas` : 'Teas';
  if (filters.q) heading = `Results for “${filters.q}”`;

  return (
    <div className="max-w-site mx-auto w-full px-6 py-10 sm:py-14">
      <TeaSectionLinks current={PAGE_ROUTES.EXPLORE} />
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{heading}</h1>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-14">
        <aside aria-label="Filters" className="lg:sticky lg:top-24 lg:self-start">
          <FilterDisclosure activeCount={activeFilterCount(filters)}>
            <ExploreFilters filters={filters} regions={regions} grades={grades} />
          </FilterDisclosure>
        </aside>

        <div className="min-w-0">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <SearchPill filters={filters} className="sm:w-80" />
            <div className="flex items-center justify-between gap-3 sm:justify-end">
              <p className="text-muted-foreground text-sm" aria-live="polite">
                {countLabel}
              </p>
              <ExploreSort filters={filters} />
            </div>
          </div>

          <div className="mt-6">
            {products.length > 0 && (
              <ul className="space-y-3">
                {products.map((product) => (
                  <li key={product.id}>
                    <ProductRow
                      product={product}
                      badge={
                        <>
                          <MatchBadge match={taste?.matches.get(product.id)} />
                          <ValueBadge value={values.get(product.id)} />
                        </>
                      }
                      action={<WantToTryButton productId={product.id} compact />}
                    />
                  </li>
                ))}
              </ul>
            )}
            {moreHref && (
              <div className="mt-6 flex justify-center">
                {/* A plain link, so the list grows without client JS and the URL keeps the count. */}
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="min-h-11 rounded-full md:min-h-0"
                >
                  <Link href={moreHref} scroll={false}>
                    Show more
                  </Link>
                </Button>
              </div>
            )}
            {products.length === 0 && narrowed && (
              <div className="bg-muted flex-center flex-col gap-3 rounded-3xl py-16 text-center">
                <p className="text-muted-foreground">{noMatchMessage(filters)}</p>
                <Link href="/explore" className="text-brand text-sm font-semibold hover:underline">
                  Clear filters
                </Link>
              </div>
            )}
            {products.length === 0 && !narrowed && (
              <div className="bg-muted flex-center flex-col gap-4 rounded-3xl py-16 text-center">
                <p className="text-muted-foreground max-w-sm">
                  {filters.category
                    ? `No ${teaName.toLowerCase()} rated yet. Be the first to rate one.`
                    : 'No teas rated yet. Be the first to rate a matcha or hojicha.'}
                </p>
                <LogDialog />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
