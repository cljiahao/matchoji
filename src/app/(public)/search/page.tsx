import type { Metadata } from 'next';
import Link from 'next/link';
import { z } from 'zod';

import { SiteSearchForm } from '@/components/layout/navbar';
import { Button } from '@/components/ui/button';
import { CafeCard, DrinkRow, hasSearchableText, searchSite } from '@/features/cafes';
import { ProductRow, listProducts, parseDiscoverParams } from '@/features/products';
import { createClient } from '@/integrations/supabase/server';
import { PAGE_ROUTES } from '@/lib/constants/routes';

import { LogDrinkButton } from '../(home)/log-drink-button';

const TEA_LIMIT = 8;
const MAX_QUERY = 80;

// The query comes from the URL: a repeated ?q= reads as no query, and a long one is cut.
const QuerySchema = z
  .string()
  .trim()
  .transform((q) => q.slice(0, MAX_QUERY))
  .catch('');

interface SearchPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({ searchParams }: SearchPageProps): Promise<Metadata> {
  const q = QuerySchema.parse((await searchParams).q);
  return {
    title: q ? `Results for “${q}”` : 'Search',
    // Result pages are thin and endless, so none belongs in a search engine.
    robots: { index: false },
  };
}

async function findAll(q: string) {
  const supabase = await createClient();
  const [places, teas] = await Promise.all([
    searchSite(supabase, q),
    listProducts(supabase, parseDiscoverParams({ q }), { limit: TEA_LIMIT }),
  ]);
  return { ...places, teas };
}

const OTHER_WAYS = [
  { label: 'Browse cafés', href: PAGE_ROUTES.CAFES },
  { label: 'Explore teas', href: PAGE_ROUTES.EXPLORE },
] as const;

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const q = QuerySchema.parse((await searchParams).q);
  const found = hasSearchableText(q) ? await findAll(q) : null;
  const nothing =
    found !== null &&
    found.cafes.length === 0 &&
    found.drinks.length === 0 &&
    found.teas.products.length === 0;

  return (
    <div className="max-w-site mx-auto w-full px-6 py-10 sm:py-14">
      <h1 className="text-3xl font-bold tracking-tight text-balance break-words sm:text-4xl">
        {found ? `Results for “${q}”` : 'Search'}
      </h1>
      <SiteSearchForm defaultValue={q} size="lg" className="mt-6 max-w-xl" />

      {!found && (
        <p className="text-muted-foreground mt-6">
          Find a café or a drink by name, or a tea to brew at home.
        </p>
      )}

      {nothing && (
        <section
          aria-labelledby="no-results"
          className="bg-muted flex-center mt-8 flex-col gap-4 rounded-3xl px-6 py-16 text-center"
        >
          <h2 id="no-results" className="text-2xl font-bold tracking-tight break-words">
            Nothing matches “{q}”
          </h2>
          <p className="text-muted-foreground max-w-sm">
            Try part of a name. If you&rsquo;ve had the drink, rate it and it gets listed.
          </p>
          <LogDrinkButton />
          <ul className="flex flex-wrap justify-center gap-2">
            {OTHER_WAYS.map((link) => (
              <li key={link.href}>
                <Button asChild variant="outline" className="min-h-11">
                  <Link href={link.href}>{link.label}</Link>
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {found && !nothing && (
        <div className="mt-10 space-y-12">
          {found.cafes.length === 0 && found.drinks.length === 0 && (
            <div className="bg-muted flex flex-col items-center gap-4 rounded-3xl px-6 py-8 text-center">
              <p className="text-muted-foreground">No cafés or drinks match “{q}” yet.</p>
              <LogDrinkButton />
            </div>
          )}

          {found.cafes.length > 0 && (
            <section aria-labelledby="found-cafes" className="space-y-4">
              <h2 id="found-cafes" className="text-2xl font-bold tracking-tight">
                Cafés
              </h2>
              <ul className="grid gap-4 sm:grid-cols-2">
                {found.cafes.map((cafe) => (
                  <li key={cafe.id}>
                    <CafeCard cafe={cafe} showCity />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {found.drinks.length > 0 && (
            <section aria-labelledby="found-drinks" className="space-y-4">
              <h2 id="found-drinks" className="text-2xl font-bold tracking-tight">
                Drinks
              </h2>
              <ul className="grid gap-4 sm:grid-cols-2">
                {found.drinks.map((drink) => (
                  <li key={drink.id}>
                    <DrinkRow drink={drink} showCafe showCity />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {found.teas.products.length > 0 && (
            <section aria-labelledby="found-teas" className="space-y-4">
              <h2 id="found-teas" className="text-2xl font-bold tracking-tight">
                Teas
              </h2>
              <ul className="space-y-3">
                {found.teas.products.map((product) => (
                  <li key={product.id}>
                    <ProductRow product={product} />
                  </li>
                ))}
              </ul>
              {found.teas.total > found.teas.products.length && (
                <Link
                  href={`${PAGE_ROUTES.EXPLORE}?q=${encodeURIComponent(q)}`}
                  className="text-brand inline-flex min-h-11 items-center text-sm font-semibold hover:underline"
                >
                  See all {found.teas.total} teas
                </Link>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
