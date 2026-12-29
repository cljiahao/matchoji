import { describe, expect, it } from 'vitest';

import { createIlikeSupabase } from '../../../../test/support/ilike-supabase';
import { searchCafes, searchDrinks } from './cafes-search';
import { SEARCH_LIMIT, searchSite } from './site-search';

const cafe = (id: string, name: string) => ({
  id,
  slug: `cafe-${id}`,
  name,
  city_slug: 'singapore',
  area: null,
  address: null,
  lat: null,
  lng: null,
  instagram_handle: null,
  website_url: null,
  status: 'approved',
  merged_into: null,
});

const drink = (id: string, name: string) => ({
  id,
  drink_id: id,
  cafe_id: 'c1',
  slug: `drink-${id}`,
  name,
  base: 'hojicha',
  style: 'latte',
  serving: 'hot',
  price: null,
  currency: 'SGD',
  photo_url: null,
  photo_credit: null,
  tea_product_id: null,
  status: 'approved',
  merged_into: null,
});

const client = (drinks: ReturnType<typeof drink>[], cafes = [cafe('c1', 'Bar')]) =>
  createIlikeSupabase({ cafes, drinks, drink_ranks: drinks, cafe_ratings: [], drink_ratings: [] });

const STORED = [drink('d1', 'Houjicha Latte'), drink('d2', 'Hojicha Latte')];
const NAMES = ['Hojicha Latte', 'Houjicha Latte'];

describe.each(['hojicha', 'Houjicha', 'HŌJICHA', 'houj', 'Hoj'])('searching %s', (query) => {
  const names = (rows: { name: string }[]) => rows.map((r) => r.name).sort();

  it('finds both spellings in the site search, as stored', async () => {
    const db = client(STORED, [cafe('c1', 'Houjicha House'), cafe('c2', 'Hojicha Bar')]);
    const found = await searchSite(db, query);
    expect(names(found.drinks)).toEqual(NAMES);
    expect(names(found.cafes)).toEqual(['Hojicha Bar', 'Houjicha House']);
  });

  it('finds both spellings in the café picker', async () => {
    const db = client([], [cafe('c1', 'Houjicha House'), cafe('c2', 'Hojicha Bar')]);
    expect(names(await searchCafes(db, query))).toEqual(['Hojicha Bar', 'Houjicha House']);
  });

  it('finds both spellings in the drink picker', async () => {
    expect(names(await searchDrinks(client(STORED), 'c1', query))).toEqual(NAMES);
  });
});

describe('the result limit', () => {
  const many = (spelling: string, count: number) =>
    Array.from({ length: count }, (_, i) =>
      drink(`${spelling}-${i}`, `${spelling} ${String(i).padStart(2, '0')}`)
    );
  const crowd = [...many('Hojicha', 30), ...many('Houjicha', 30)];

  it('shares the drink picker between the spellings by the rest of the name', async () => {
    const found = await searchDrinks(client(crowd), 'c1', 'hojicha');
    expect(found.map((d) => d.name)).toEqual([
      'Hojicha 00',
      'Houjicha 00',
      'Hojicha 01',
      'Houjicha 01',
      'Hojicha 02',
      'Houjicha 02',
      'Hojicha 03',
      'Houjicha 03',
    ]);
  });

  it('shares the site search the same way', async () => {
    const { drinks } = await searchSite(client(crowd), 'houjicha');
    expect(drinks).toHaveLength(SEARCH_LIMIT);
    expect(drinks.filter((d) => d.name.startsWith('Houjicha'))).toHaveLength(SEARCH_LIMIT / 2);
  });
});

describe('characters that mean something to the database', () => {
  const rows = [drink('d1', 'Hojicha Latte'), drink('d2', 'Matcha 100%_off*, (iced) Latte')];

  it.each(['%', '_', '*', ',', '(', ')'])('never widens a picker search on %j', async (c) => {
    // Read as a wildcard or as syntax, the character would reach this hyphenated name.
    const hyphenated = [drink('d3', 'Hojicha-Latte')];
    const found = await searchDrinks(client(hyphenated), 'c1', `Hojicha${c}Latte`);
    expect(found).toEqual([]);
  });

  it.each(['100%', '_off', '(iced)'])('matches %j as plain text in the site search', async (q) => {
    const found = await searchSite(client(rows), q);
    expect(found.drinks.map((d) => d.id)).toEqual(['d2']);
  });
});
