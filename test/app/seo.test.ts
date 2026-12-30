import { beforeEach, describe, expect, it, vi } from 'vitest';

import { COURSES, GUIDES, RECIPES } from '@/features/learn';

import { createFakeSupabase, type QueryResult } from '../support/fake-supabase';

const server = vi.hoisted(() => ({ current: null as unknown }));
vi.mock('@/integrations/supabase/server', () => ({ createClient: async () => server.current }));
vi.mock('next/server', () => ({ connection: vi.fn(async () => undefined) }));

import robots from '@/app/robots';
import sitemap from '@/app/sitemap';

const NO_ROWS: QueryResult = { data: [], error: null };

function useServer(results: Record<string, QueryResult | QueryResult[]>) {
  // Cafés and drinks are read for the sitemap too; most cases have none.
  const fake = createFakeSupabase({
    cafes: NO_ROWS,
    drinks: NO_ROWS,
    drink_ratings: NO_ROWS,
    drink_ranks: NO_ROWS,
    public_profiles: NO_ROWS,
    cafe_ratings: NO_ROWS,
    ...results,
  });
  server.current = fake.client;
  return fake;
}

beforeEach(() => {
  vi.clearAllMocks();
});

const catalogueRow = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  name: `Tea ${id}`,
  brand: null,
  category: 'matcha',
  grade: null,
  region_id: null,
  region_name: null,
  supply: null,
  image_url: null,
  shop_url: null,
  created_at: '2026-10-01T00:00:00Z',
  review_count: 0,
  avg_stars: null,
  ...extra,
});

describe('sitemap', () => {
  it('lists the browse and Learn pages and every catalogue tea', async () => {
    useServer({
      catalogue_teas: { data: [catalogueRow('t1')], error: null },
      cafes: {
        data: [{ id: 'c1', slug: 'kurasu-bugis', updated_at: '2026-11-01T00:00:00Z' }],
        error: null,
        count: 1,
      },
      drinks: {
        data: [{ cafe_id: 'c1', slug: 'hojicha-latte', updated_at: '2026-11-02T00:00:00Z' }],
        error: null,
      },
    });
    const urls = (await sitemap()).map((entry) => entry.url);
    expect(urls).toEqual([
      'http://localhost:3000/?city=singapore',
      'http://localhost:3000/cafes?city=singapore',
      'http://localhost:3000/?city=johor-bahru',
      'http://localhost:3000/cafes?city=johor-bahru',
      'http://localhost:3000/explore',
      'http://localhost:3000/regions',
      'http://localhost:3000/shops',
      'http://localhost:3000/about/how-we-rate',
      'http://localhost:3000/learn',
      ...RECIPES.map((r) => `http://localhost:3000/learn/recipes/${r.slug}`),
      ...GUIDES.map((g) => `http://localhost:3000/learn/guides/${g.slug}`),
      ...COURSES.flatMap((c) => [
        `http://localhost:3000/learn/courses/${c.slug}`,
        ...c.lessons.map((l) => `http://localhost:3000/learn/courses/${c.slug}/${l.slug}`),
      ]),
      'http://localhost:3000/products/t1',
      'http://localhost:3000/cafes/kurasu-bugis',
      'http://localhost:3000/cafes/kurasu-bugis/hojicha-latte',
    ]);
  });

  it('leaves the empty café, taster and drinks pages out, matching their noindex', async () => {
    useServer({ catalogue_teas: NO_ROWS });
    const urls = (await sitemap()).map((entry) => entry.url);
    expect(urls).toContain('http://localhost:3000/?city=singapore');
    expect(urls).not.toContain('http://localhost:3000/cafes?city=singapore');
    expect(urls).not.toContain('http://localhost:3000/tasters');
    expect(urls.filter((url) => url.includes('/drinks'))).toEqual([]);
  });

  it('never lists the redirected tea and supply pages, however many teas are rated', async () => {
    const rated = Array.from({ length: 5 }, (_, i) =>
      catalogueRow(`r${i}`, { review_count: 3, avg_stars: 4 })
    );
    useServer({ catalogue_teas: { data: rated, error: null } });
    const urls = (await sitemap()).map((entry) => entry.url);
    expect(urls.filter((url) => url.includes('/top/teas') || url.includes('/supply'))).toEqual([]);
    expect(urls).not.toContain('http://localhost:3000/top/matcha');
  });

  it('lists /drinks with a tea, escaped so the XML stays well formed', async () => {
    useServer({
      catalogue_teas: NO_ROWS,
      drink_ranks: { data: null, error: null, count: 1 },
    });
    const urls = (await sitemap()).map((entry) => entry.url);
    expect(urls).toContain('http://localhost:3000/drinks?city=singapore');
    expect(urls).toContain('http://localhost:3000/drinks?city=singapore&amp;base=matcha');
    expect(urls.filter((url) => url.includes('/top'))).toEqual([]);
  });

  it('throws the Supabase error', async () => {
    const error = new Error('down');
    useServer({ catalogue_teas: { data: null, error } });
    await expect(sitemap()).rejects.toBe(error);
  });
});

describe('robots', () => {
  it('keeps personal and admin pages out and points at the sitemap', () => {
    const rules = robots();
    expect(rules.rules).toMatchObject({
      disallow: ['/admin', '/account', '/journal', '/sell', '/auth', '/api/'],
    });
    expect(rules.sitemap).toBe('http://localhost:3000/sitemap.xml');
  });
});
