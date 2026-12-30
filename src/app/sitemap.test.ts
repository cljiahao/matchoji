import { describe, expect, it, vi } from 'vitest';

vi.mock('next/server', () => ({ connection: async () => undefined }));
vi.mock('@/integrations/supabase/server', () => ({ createClient: async () => ({}) }));
vi.mock('@/features/products', () => ({ listCatalogue: async () => [] }));

const state = vi.hoisted(() => ({
  cafesByCity: { singapore: [{ id: 'c1' }], 'johor-bahru': [] as unknown[] },
  tasters: [{ id: 't1' }] as unknown[],
  drinks: ['singapore', 'singapore hojicha'] as string[],
}));

vi.mock('./sitemap-counts', () => ({
  cityHasCafes: async (_: unknown, city: 'singapore' | 'johor-bahru') =>
    state.cafesByCity[city].length > 0,
  cityHasDrinks: async (_: unknown, city: string, base?: string) =>
    state.drinks.includes(base ? `${city} ${base}` : city),
  hasTrustedTasters: async () => state.tasters.length > 0,
}));
vi.mock('@/features/cafes', () => ({
  CITIES: [{ slug: 'singapore' }, { slug: 'johor-bahru' }],
  cityHref: (path: string, city: string) => `${path}?city=${city}`,
  drinksHref: ({ city, base }: { city: string; base?: string }) =>
    ['/drinks?city=' + city, ...(base ? ['base=' + base] : [])].join('&'),
  listCafeSitemapEntries: async () => [
    { path: '/cafes/kurasu-bugis', lastModified: '2026-11-01T00:00:00Z' },
    { path: '/cafes/kurasu-bugis/hojicha-latte', lastModified: undefined },
  ],
}));

import sitemap from './sitemap';

describe('sitemap', () => {
  const full = async () =>
    (await sitemap()).map((entry) => entry.url.replace(/^https?:\/\/[^/]+/, ''));

  it('lists each city’s home as its own canonical URL', async () => {
    const urls = await full();
    expect(urls).toContain('/?city=singapore');
    expect(urls).toContain('/?city=johor-bahru');
    expect(urls).not.toContain('/');
  });

  it('lists only cities that have cafés, by their canonical URL', async () => {
    const urls = await full();
    expect(urls).toContain('/cafes?city=singapore');
    expect(urls).not.toContain('/cafes?city=johor-bahru');
    expect(urls).not.toContain('/cafes');
  });

  it('leaves out the empty /tasters index, matching its noindex', async () => {
    state.tasters = [];
    expect(await full()).not.toContain('/tasters');
    state.tasters = [{ id: 't1' }];
  });

  it('lists /drinks only for the city and tea combinations that have drinks', async () => {
    const drinks = (await full()).filter((url) => url.startsWith('/drinks'));
    // Johor Bahru has none here, and Singapore no matcha.
    expect(drinks).toEqual(['/drinks?city=singapore', '/drinks?city=singapore&amp;base=hojicha']);
  });

  it('lists approved cafés and drinks', async () => {
    const entries = await sitemap();
    const urls = entries.map((entry) => new URL(entry.url).pathname);
    expect(urls).toContain('/cafes/kurasu-bugis');
    expect(urls).toContain('/cafes/kurasu-bugis/hojicha-latte');
    expect(entries.find((e) => e.url.endsWith('/cafes/kurasu-bugis'))?.lastModified).toBe(
      '2026-11-01T00:00:00Z'
    );
  });

  it('lists the tasters index and how we rate', async () => {
    const urls = (await sitemap()).map((entry) => new URL(entry.url).pathname);
    expect(urls).toContain('/tasters');
    expect(urls).toContain('/about/how-we-rate');
  });

  it('lists no redirected page', async () => {
    const urls = (await sitemap()).map((entry) => new URL(entry.url).pathname);
    expect(urls.filter((url) => url.startsWith('/top'))).toEqual([]);
    expect(urls).not.toContain('/regions/supply');
  });

  it('omits /sell', async () => {
    const urls = (await sitemap()).map((entry) => new URL(entry.url).pathname);
    expect(urls).toContain('/explore');
    expect(urls).not.toContain('/sell');
  });
});
