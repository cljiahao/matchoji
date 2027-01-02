import { describe, expect, it } from 'vitest';

import { createFakeSupabase } from '../../../../test/support/fake-supabase';
import {
  countDrinks,
  getCafePage,
  getDrinkPage,
  listCafes,
  listCafeSitemapEntries,
  listCities,
  listDrinkFilterOptions,
  listDrinksPage,
  listHomeLattes,
  listLatestTasterDrinkReviews,
  listSimilarDrinks,
} from './cafes-service';

const ok = (data: unknown) => ({ data, error: null });

const cafeRow = (over: Record<string, unknown> = {}) => ({
  id: 'c1',
  slug: 'kurasu-bugis',
  name: 'Kurasu',
  city_slug: 'singapore',
  area: 'Bugis',
  address: '1 Bugis St',
  lat: 1.3,
  lng: 103.85,
  instagram_handle: 'kurasu',
  website_url: null,
  status: 'approved',
  merged_into: null,
  created_at: '2026-11-01T00:00:00Z',
  updated_at: '2026-11-01T00:00:00Z',
  ...over,
});

const drinkRow = (over: Record<string, unknown> = {}) => ({
  id: 'd1',
  cafe_id: 'c1',
  slug: 'hojicha-latte',
  name: 'Hojicha Latte',
  base: 'hojicha',
  style: 'latte',
  serving: 'both',
  price: 7.5,
  currency: 'SGD',
  photo_url: null,
  photo_credit: null,
  tea_product_id: null,
  status: 'approved',
  merged_into: null,
  created_at: '2026-11-01T00:00:00Z',
  updated_at: '2026-11-01T00:00:00Z',
  ...over,
});

const ratingRow = (drink_id: string, over: Record<string, unknown> = {}) => ({
  drink_id,
  taster_count: 0,
  taster_avg: null,
  taster_disclosed_count: 0,
  community_count: 0,
  community_avg: null,
  ...over,
});

const cafeRating = (cafe_id: string, over: Record<string, unknown> = {}) => ({
  cafe_id,
  drink_count: 1,
  taster_count: 0,
  taster_disclosed_count: 0,
  taster_avg: null,
  community_count: 0,
  community_avg: null,
  ...over,
});

const reviewRow = (over: Record<string, unknown> = {}) => ({
  id: 'r1',
  product_id: null,
  drink_id: 'd1',
  user_id: 'u1',
  author_private: false,
  stars: 4,
  notes: 'Roasty',
  photo_url: null,
  created_at: '2026-11-05T00:00:00Z',
  flavor_notes: [],
  sweetness: null,
  umami: null,
  bitterness: null,
  body: null,
  prep_method: null,
  dose_g: null,
  water_ml: null,
  water_temp_c: null,
  tasted_on: '2026-11-05',
  harvest_year: null,
  flush: null,
  instagram_url: null,
  disclosure: 'none',
  tea_strength: null,
  roast: null,
  by_trusted_taster: false,
  ...over,
});

const drinkNode = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  slug: `drink-${id}`,
  cafe_id: 'c1',
  status: 'approved',
  merged_into: null,
  ...over,
});

const missing = { data: null, error: { code: '42P01', message: 'no table' } };

const eqCalls = (calls: { table: string; method: string; args: unknown[] }[], table: string) =>
  calls.filter((c) => c.table === table && c.method === 'eq').map((c) => c.args);

describe('listCities', () => {
  it('lists the two seeded cities with their currency', async () => {
    const cities = await listCities();
    expect(cities.map((c) => [c.slug, c.currency])).toEqual([
      ['singapore', 'SGD'],
      ['johor-bahru', 'MYR'],
    ]);
  });
});

describe('listCafes', () => {
  it('filters by city and area', async () => {
    const { client, calls } = createFakeSupabase({
      cafes: ok([cafeRow()]),
      cafe_photos: ok([]),
      cafe_ratings: ok([cafeRating('c1', { taster_count: 1, taster_avg: '4.50' })]),
    });
    const cafes = await listCafes(client, { city: 'singapore', area: 'Bugis' });
    expect(cafes).toHaveLength(1);
    expect(cafes[0]).toMatchObject({ slug: 'kurasu-bugis', drinkCount: 1 });
    expect(cafes[0].scores.tasterAvg).toBe(4.5);
    expect(eqCalls(calls, 'cafes')).toEqual(
      expect.arrayContaining([
        ['city_slug', 'singapore'],
        ['area', 'Bugis'],
        ['status', 'approved'],
      ])
    );
  });

  it('keeps only cafés with a taster review when asked', async () => {
    const { client } = createFakeSupabase({
      cafes: ok([cafeRow(), cafeRow({ id: 'c2', slug: 'other' })]),
      cafe_photos: ok([]),
      cafe_ratings: ok([cafeRating('c1', { taster_count: 1, taster_avg: 4 }), cafeRating('c2')]),
    });
    const cafes = await listCafes(client, { city: 'singapore', tasterOnly: true });
    expect(cafes.map((c) => c.id)).toEqual(['c1']);
  });

  it('returns [] on 42P01', async () => {
    const { client } = createFakeSupabase({ cafes: missing });
    expect(await listCafes(client, { city: 'singapore' })).toEqual([]);
  });

  it('throws other errors', async () => {
    const { client } = createFakeSupabase({
      cafes: { data: null, error: new Error('boom') },
    });
    await expect(listCafes(client, { city: 'singapore' })).rejects.toThrow('boom');
  });
});

describe('getCafePage', () => {
  it('redirects merged café', async () => {
    const { client } = createFakeSupabase({
      cafes: [ok(cafeRow({ merged_into: 'c9' })), ok(cafeRow({ id: 'c9', slug: 'kurasu-new' }))],
    });
    expect(await getCafePage(client, 'kurasu-bugis')).toEqual({
      kind: 'redirect',
      to: '/cafes/kurasu-new',
    });
  });

  it('is missing for an unknown, rejected or unreadable café', async () => {
    for (const result of [ok(null), ok(cafeRow({ status: 'rejected' })), missing]) {
      const { client } = createFakeSupabase({ cafes: result });
      expect(await getCafePage(client, 'x')).toEqual({ kind: 'missing' });
    }
  });

  it('is missing when the survivor of a merge cannot be read', async () => {
    const { client } = createFakeSupabase({
      cafes: [ok(cafeRow({ merged_into: 'c9' })), ok(null)],
    });
    expect(await getCafePage(client, 'kurasu-bugis')).toEqual({ kind: 'missing' });
  });

  it('follows a chain of merges to the final café in one redirect', async () => {
    const { client } = createFakeSupabase({
      cafes: [
        ok(cafeRow({ id: 'a', slug: 'cafe-a', merged_into: 'b' })),
        ok(cafeRow({ id: 'b', slug: 'cafe-b', merged_into: 'c' })),
        ok(cafeRow({ id: 'c', slug: 'cafe-c' })),
      ],
    });
    expect(await getCafePage(client, 'cafe-a')).toEqual({ kind: 'redirect', to: '/cafes/cafe-c' });
  });

  it('is missing when merges loop back on themselves', async () => {
    const { client } = createFakeSupabase({
      cafes: [
        ok(cafeRow({ id: 'a', slug: 'cafe-a', merged_into: 'b' })),
        ok(cafeRow({ id: 'b', slug: 'cafe-b', merged_into: 'a' })),
      ],
    });
    expect(await getCafePage(client, 'cafe-a')).toEqual({ kind: 'missing' });
  });

  it('is missing when a merge chain is longer than the hop cap', async () => {
    const link = (n: number) =>
      ok(cafeRow({ id: `n${n}`, slug: `cafe-${n}`, merged_into: `n${n + 1}` }));
    const { client } = createFakeSupabase({
      cafes: [0, 1, 2, 3, 4, 5, 6].map(link),
    });
    expect(await getCafePage(client, 'cafe-0')).toEqual({ kind: 'missing' });
  });

  it('is missing when the final survivor of a merge was rejected', async () => {
    const { client } = createFakeSupabase({
      cafes: [
        ok(cafeRow({ id: 'a', merged_into: 'b' })),
        ok(cafeRow({ id: 'b', status: 'rejected' })),
      ],
    });
    expect(await getCafePage(client, 'kurasu-bugis')).toEqual({ kind: 'missing' });
  });

  it('lists the café drinks with their scores', async () => {
    const { client } = createFakeSupabase({
      cafes: ok(cafeRow()),
      drinks: ok([drinkRow()]),
      drink_ratings: ok([ratingRow('d1', { taster_count: 2, taster_avg: '4.00' })]),
      cafe_photos: ok([]),
      cafe_ratings: ok(cafeRating('c1', { taster_count: 2, taster_avg: '4.20' })),
    });
    const page = await getCafePage(client, 'kurasu-bugis');
    if (page.kind !== 'found') throw new Error('expected found');
    expect(page.scores.tasterAvg).toBeCloseTo(4.2);
    expect(page.cafe.name).toBe('Kurasu');
    expect(page.drinks[0].scores.tasterCount).toBe(2);
    expect(page.drinks[0].cafe).toMatchObject({ slug: 'kurasu-bugis', name: 'Kurasu' });
  });

  it('carries the disclosed count and counts reviews, the unit the average is over', async () => {
    const { client } = createFakeSupabase({
      cafes: ok(cafeRow()),
      drinks: ok([drinkRow()]),
      drink_ratings: ok([
        ratingRow('d1', { taster_count: 3, taster_avg: 4, taster_disclosed_count: 2 }),
      ]),
      cafe_photos: ok([]),
      cafe_ratings: ok(
        cafeRating('c1', { taster_count: 3, taster_avg: '4.00', taster_disclosed_count: 2 })
      ),
    });
    const page = await getCafePage(client, 'kurasu-bugis');
    if (page.kind !== 'found') throw new Error('expected found');
    expect(page.scores).toMatchObject({ tasterCount: 3, tasterDisclosedCount: 2 });
    expect(page.drinks[0].scores.tasterDisclosedCount).toBe(2);
  });

  it('shows a café with no drinks without querying ratings', async () => {
    const { client, calls } = createFakeSupabase({
      cafes: ok(cafeRow()),
      drinks: ok([]),
      cafe_photos: ok([]),
      cafe_ratings: ok(null),
    });
    const page = await getCafePage(client, 'kurasu-bugis');
    expect(page).toMatchObject({ kind: 'found', drinks: [] });
    expect(calls.some((c) => c.table === 'drink_ratings')).toBe(false);
  });
});

describe('getDrinkPage', () => {
  it('returns where the café is, for directions, from the row it already reads', async () => {
    const { client, calls } = createFakeSupabase({
      cafes: ok(cafeRow()),
      drinks: ok(drinkRow()),
      drink_ratings: ok(null),
      'rpc:drink_reviews': ok([]),
    });
    const page = await getDrinkPage(client, 'kurasu-bugis', 'hojicha-latte');
    if (page.kind !== 'found') throw new Error('expected found');
    expect(page.cafeLocation).toEqual({ lat: 1.3, lng: 103.85, address: '1 Bugis St' });
    expect(calls.filter((c) => c.table === 'cafes' && c.method === 'select')).toHaveLength(1);
  });

  it('redirects rejected drink to café', async () => {
    const { client } = createFakeSupabase({
      cafes: ok(cafeRow()),
      drinks: ok(drinkRow({ status: 'rejected' })),
    });
    expect(await getDrinkPage(client, 'kurasu-bugis', 'hojicha-latte')).toEqual({
      kind: 'redirect',
      to: '/cafes/kurasu-bugis',
    });
  });

  it('redirects a merged drink to the survivor page', async () => {
    const { client } = createFakeSupabase({
      cafes: [ok(cafeRow()), ok({ slug: 'other-cafe' })],
      drinks: [
        ok(drinkRow({ merged_into: 'd9' })),
        ok(drinkNode('d9', { cafe_id: 'c2', slug: 'hojicha-latte-2' })),
      ],
    });
    expect(await getDrinkPage(client, 'kurasu-bugis', 'hojicha-latte')).toEqual({
      kind: 'redirect',
      to: '/cafes/other-cafe/hojicha-latte-2',
    });
  });

  it('redirects to the surviving café when a merge moved the drink', async () => {
    const { client } = createFakeSupabase({
      cafes: [ok(cafeRow({ merged_into: 'c9' })), ok(cafeRow({ id: 'c9', slug: 'kurasu-new' }))],
      drinks: ok(null),
    });
    expect(await getDrinkPage(client, 'kurasu-bugis', 'hojicha-latte')).toEqual({
      kind: 'redirect',
      to: '/cafes/kurasu-new/hojicha-latte',
    });
  });

  it('follows a merged café chain reached through a drink slug', async () => {
    const { client } = createFakeSupabase({
      cafes: [
        ok(cafeRow({ id: 'a', slug: 'cafe-a', merged_into: 'b' })),
        ok(cafeRow({ id: 'b', slug: 'cafe-b', merged_into: 'c' })),
        ok(cafeRow({ id: 'c', slug: 'cafe-c' })),
      ],
      drinks: ok(null),
    });
    expect(await getDrinkPage(client, 'cafe-a', 'hojicha-latte')).toEqual({
      kind: 'redirect',
      to: '/cafes/cafe-c/hojicha-latte',
    });
  });

  it('is missing when a merged café chain loops', async () => {
    const { client } = createFakeSupabase({
      cafes: [
        ok(cafeRow({ id: 'a', merged_into: 'b' })),
        ok(cafeRow({ id: 'b', merged_into: 'a' })),
      ],
      drinks: ok(null),
    });
    expect(await getDrinkPage(client, 'kurasu-bugis', 'hojicha-latte')).toEqual({
      kind: 'missing',
    });
  });

  it('follows a chain of drink merges to the final drink in one redirect', async () => {
    const { client } = createFakeSupabase({
      cafes: ok(cafeRow()),
      drinks: [
        ok(drinkRow({ id: 'd1', merged_into: 'd2' })),
        ok(drinkNode('d2', { slug: 'drink-2', merged_into: 'd3' })),
        ok(drinkNode('d3', { slug: 'drink-3' })),
      ],
    });
    expect(await getDrinkPage(client, 'kurasu-bugis', 'hojicha-latte')).toEqual({
      kind: 'redirect',
      to: '/cafes/kurasu-bugis/drink-3',
    });
  });

  it('is missing when drink merges loop, and falls back to the café when the survivor is gone or rejected', async () => {
    const looping = createFakeSupabase({
      cafes: ok(cafeRow()),
      drinks: [
        ok(drinkRow({ id: 'd1', merged_into: 'd2' })),
        ok(drinkNode('d2', { merged_into: 'd1' })),
      ],
    });
    expect(await getDrinkPage(looping.client, 'kurasu-bugis', 'hojicha-latte')).toEqual({
      kind: 'missing',
    });

    for (const survivor of [ok(null), ok(drinkNode('d2', { status: 'rejected' }))]) {
      const { client } = createFakeSupabase({
        cafes: ok(cafeRow()),
        drinks: [ok(drinkRow({ merged_into: 'd2' })), survivor],
      });
      expect(await getDrinkPage(client, 'kurasu-bugis', 'hojicha-latte')).toEqual({
        kind: 'redirect',
        to: '/cafes/kurasu-bugis',
      });
    }
  });

  it('shows the drink without reviews or names when their database objects are missing', async () => {
    const noFunction = { data: null, error: { code: 'PGRST202', message: 'no function' } };
    const { client } = createFakeSupabase({
      cafes: ok(cafeRow()),
      drinks: ok(drinkRow()),
      drink_ratings: missing,
      'rpc:drink_reviews': noFunction,
    });
    const page = await getDrinkPage(client, 'kurasu-bugis', 'hojicha-latte');
    expect(page).toMatchObject({ kind: 'found', tasterReviews: [], communityReviews: [] });

    const names = createFakeSupabase({
      cafes: ok(cafeRow()),
      drinks: ok(drinkRow()),
      drink_ratings: ok(null),
      'rpc:drink_reviews': ok([reviewRow({ user_id: 'u1' })]),
      public_profiles: missing,
    });
    const named = await getDrinkPage(names.client, 'kurasu-bugis', 'hojicha-latte');
    if (named.kind !== 'found') throw new Error('expected found');
    expect(named.communityReviews[0].reviewerName).toBe('Former taster');
  });

  it('caps the drink_reviews read', async () => {
    const { client, calls } = createFakeSupabase({
      cafes: ok(cafeRow()),
      drinks: ok(drinkRow()),
      drink_ratings: ok(null),
      'rpc:drink_reviews': ok([]),
    });
    await getDrinkPage(client, 'kurasu-bugis', 'hojicha-latte');
    expect(calls).toContainEqual(expect.objectContaining({ method: 'limit', args: [100] }));
  });

  it('is missing for an unknown café, drink or rejected café', async () => {
    const cases = [
      { cafes: ok(null), drinks: ok(null) },
      { cafes: ok(cafeRow()), drinks: ok(null) },
      { cafes: ok(cafeRow({ status: 'rejected' })), drinks: ok(drinkRow()) },
    ];
    for (const queued of cases) {
      const { client } = createFakeSupabase(queued);
      expect(await getDrinkPage(client, 'a', 'b')).toEqual({ kind: 'missing' });
    }
  });

  it('splits taster and community reviews', async () => {
    const { client } = createFakeSupabase({
      cafes: ok(cafeRow()),
      drinks: ok(drinkRow({ tea_product_id: 'p1' })),
      drink_ratings: ok(ratingRow('d1', { taster_count: 1, taster_avg: 5, community_count: 1 })),
      'rpc:drink_reviews': ok([
        reviewRow({ id: 'r1', by_trusted_taster: true, user_id: 'u1' }),
        reviewRow({ id: 'r2', user_id: 'u2' }),
        reviewRow({ id: 'r3', user_id: null }),
      ]),
      public_profiles: ok([
        { id: 'u1', display_name: 'Mei' },
        { id: 'u2', display_name: 'Ken' },
      ]),
      products: ok({ id: 'p1', name: 'Hojicha Powder' }),
    });
    const page = await getDrinkPage(client, 'kurasu-bugis', 'hojicha-latte');
    if (page.kind !== 'found') throw new Error('expected found');
    expect(page.tasterReviews.map((r) => r.reviewerName)).toEqual(['Mei']);
    expect(page.communityReviews.map((r) => r.reviewerName)).toEqual(['Ken', 'Former taster']);
    expect(page.teaProduct).toEqual({ id: 'p1', name: 'Hojicha Powder' });
    expect(page.drink.scores.tasterAvg).toBe(5);
  });

  it('names a private author as a private taster and skips the tea lookup when unset', async () => {
    const { client, calls } = createFakeSupabase({
      cafes: ok(cafeRow()),
      drinks: ok(drinkRow()),
      drink_ratings: ok(null),
      'rpc:drink_reviews': ok([reviewRow({ user_id: null, author_private: true })]),
    });
    const page = await getDrinkPage(client, 'kurasu-bugis', 'hojicha-latte');
    if (page.kind !== 'found') throw new Error('expected found');
    expect(page.communityReviews[0].reviewerName).toBe('Private taster');
    expect(page.teaProduct).toBeNull();
    expect(calls.some((c) => c.table === 'products')).toBe(false);
  });
});

// A drink_ranks read already ordered and counted by the database; the service hydrates the ids.
const ranks = (ids: string[], count = ids.length) => ({
  data: ids.map((drink_id) => ({ drink_id })),
  error: null,
  count,
});

const hydration = (ids: string[], ratings: unknown[] = []) => ({
  drinks: ok(ids.map((id) => drinkRow({ id, name: `Drink ${id}` }))),
  cafes: ok([cafeRow()]),
  drink_ratings: ok(ratings),
});

const filtersOn = (calls: { table: string; method: string; args: unknown[] }[], table: string) =>
  calls.filter((c) => c.table === table && c.method === 'eq').map((c) => c.args);

describe('countDrinks', () => {
  it('counts one base of one city without loading rows', async () => {
    const { client, calls } = createFakeSupabase({
      drink_ranks: { data: null, error: null, count: 12 },
    });
    expect(await countDrinks(client, { city: 'singapore', base: 'matcha' })).toBe(12);
    expect(filtersOn(calls, 'drink_ranks')).toEqual([
      ['city_slug', 'singapore'],
      ['base', 'matcha'],
    ]);
    expect(calls).toContainEqual(
      expect.objectContaining({
        method: 'select',
        args: ['drink_id', { count: 'exact', head: true }],
      })
    );
  });

  it('is zero without the view and throws any other failure', async () => {
    const gone = createFakeSupabase({ drink_ranks: missing });
    expect(await countDrinks(gone.client, { city: 'singapore', base: 'hojicha' })).toBe(0);
    const failure = { code: '500', message: 'down' };
    const down = createFakeSupabase({ drink_ranks: { data: null, error: failure } });
    await expect(countDrinks(down.client, { city: 'singapore', base: 'hojicha' })).rejects.toBe(
      failure
    );
  });
});

describe('listHomeLattes', () => {
  // [drink id, café id, qualifies]
  type Row = [string, string, boolean];
  const fake = (pages: Row[][], total = pages.flat().length) =>
    createFakeSupabase({
      drink_ranks: pages.map((rows) => ({
        data: rows.map(([drink_id, , qualifies]) => ({ drink_id, qualifies })),
        error: null,
        count: total,
      })),
      drinks: pages.map((rows) =>
        ok(rows.map(([id, cafe_id]) => drinkRow({ id, cafe_id, name: `Drink ${id}` })))
      ),
      cafes: ok(['c1', 'c2', 'c3', 'c4', 'c5'].map((id) => cafeRow({ id }))),
      drink_ratings: ok([]),
    });
  const ids = async (client: ReturnType<typeof fake>['client']) =>
    (await listHomeLattes(client, { city: 'singapore', base: 'hojicha' })).map((d) => d.id);
  const reads = (calls: { table: string; method: string; args: unknown[] }[]) =>
    calls.filter((c) => c.table === 'drink_ranks' && c.method === 'range').map((c) => c.args);

  it('reads lattes of one base and takes four in the list’s order', async () => {
    const { client, calls } = fake([
      [
        ['d1', 'c1', false],
        ['d2', 'c2', false],
        ['d3', 'c3', false],
        ['d4', 'c4', false],
        ['d5', 'c5', false],
      ],
    ]);
    expect(await ids(client)).toEqual(['d1', 'd2', 'd3', 'd4']);
    expect(filtersOn(calls, 'drink_ranks')).toEqual([
      ['city_slug', 'singapore'],
      ['base', 'hojicha'],
      ['style', 'latte'],
    ]);
  });

  it('takes one unranked drink per café and never drops a ranked one for it', async () => {
    const { client } = fake([
      [
        ['d1', 'c1', true],
        ['d2', 'c1', true],
        ['d3', 'c1', false],
        ['d4', 'c1', false],
        ['d5', 'c2', false],
      ],
    ]);
    expect(await ids(client)).toEqual(['d1', 'd2', 'd3', 'd5']);
  });

  it('reads further when one café fills a page', async () => {
    const full: Row[] = Array.from({ length: 20 }, (_, i) => [`a${i}`, 'c1', false]);
    const { client, calls } = fake(
      [
        full,
        [
          ['b1', 'c2', false],
          ['b2', 'c3', false],
        ],
      ],
      22
    );
    expect(await ids(client)).toEqual(['a0', 'b1', 'b2']);
    expect(reads(calls)).toEqual([
      [0, 19],
      [20, 39],
    ]);
  });

  it('stops after five pages', async () => {
    const full: Row[] = Array.from({ length: 20 }, (_, i) => [`a${i}`, 'c1', false]);
    const { client, calls } = fake([full], 1000);
    expect(await ids(client)).toEqual(['a0']);
    expect(reads(calls)).toHaveLength(5);
  });

  it('is empty for a base with no lattes', async () => {
    const { client } = fake([[]]);
    expect(await ids(client)).toEqual([]);
  });
});

describe('listSimilarDrinks', () => {
  const drink = {
    id: 'd1',
    cafeId: 'c1',
    slug: 'hojicha-latte',
    name: 'Hojicha Latte',
    base: 'hojicha' as const,
    style: 'latte' as const,
    serving: 'both' as const,
    price: 7.5,
    currency: 'SGD' as const,
    photoUrl: null,
    photoCredit: null,
    teaProductId: null,
    status: 'approved' as const,
  };

  it('takes the best-ranked matches, ranked before the limit, never the drink itself', async () => {
    const { client, calls } = createFakeSupabase({
      drink_ranks: ranks(['d2', 'd5']),
      ...hydration(['d2', 'd5']),
    });
    const similar = await listSimilarDrinks(client, drink, 'singapore');
    expect(similar.map((d) => d.id)).toEqual(['d2', 'd5']);
    expect(filtersOn(calls, 'drink_ranks')).toEqual(
      expect.arrayContaining([
        ['base', 'hojicha'],
        ['style', 'latte'],
      ])
    );
    expect(calls).toContainEqual(
      expect.objectContaining({ table: 'drink_ranks', method: 'neq', args: ['drink_id', 'd1'] })
    );
    expect(calls).toContainEqual(
      expect.objectContaining({ table: 'drink_ranks', method: 'range', args: [0, 3] })
    );
    const order = calls
      .filter((c) => c.table === 'drink_ranks' && c.method === 'order')
      .map((c) => c.args[0]);
    expect(order[0]).toBe('has_taster');
  });
});

describe('listDrinksPage', () => {
  const page = (rows: [string, boolean][], count = rows.length) => ({
    data: rows.map(([drink_id, qualifies]) => ({ drink_id, qualifies })),
    error: null,
    count,
  });

  it('applies every filter, orders for the list and says which drinks qualify', async () => {
    const { client, calls } = createFakeSupabase({
      drink_ranks: page(
        [
          ['d2', true],
          ['d1', false],
        ],
        41
      ),
      ...hydration(['d1', 'd2']),
    });
    const result = await listDrinksPage(client, {
      city: 'singapore',
      base: 'hojicha',
      style: 'latte',
      area: 'Tiong Bahru',
      page: 2,
    });

    expect(result.drinks.map((d) => [d.id, d.qualifies])).toEqual([
      ['d2', true],
      ['d1', false],
    ]);
    expect([result.total, result.pageCount, result.page]).toEqual([41, 3, 2]);
    expect(filtersOn(calls, 'drink_ranks')).toEqual([
      ['city_slug', 'singapore'],
      ['base', 'hojicha'],
      ['style', 'latte'],
      ['area', 'Tiong Bahru'],
    ]);
    // No second argument means ascending.
    expect(
      calls.filter((c) => c.table === 'drink_ranks' && c.method === 'order').map((c) => c.args)
    ).toEqual([
      ['qualifies', { ascending: false }],
      ['has_taster', { ascending: false }],
      ['list_score', { ascending: false }],
      ['list_count', { ascending: false }],
      ['list_priced', { ascending: false }],
      ['name'],
      ['drink_id'],
    ]);
    expect(calls).toContainEqual(
      expect.objectContaining({ table: 'drink_ranks', method: 'range', args: [20, 39] })
    );
  });

  it('ignores unknown filter values and refuses an unknown city', async () => {
    const { client, calls } = createFakeSupabase({ drink_ranks: page([]) });
    const result = await listDrinksPage(client, {
      city: 'singapore',
      base: 'coffee' as never,
      style: 'iced_latte' as never,
      area: '',
      page: 'abc' as never,
    });
    expect(result).toEqual({ drinks: [], total: 0, pageCount: 1, page: 1 });
    expect(filtersOn(calls, 'drink_ranks')).toEqual([['city_slug', 'singapore']]);
    await expect(listDrinksPage(client, { city: 'tokyo' as never })).rejects.toThrow();
  });

  it('keeps the total for a page past the end', async () => {
    const { client } = createFakeSupabase({
      drink_ranks: [
        { data: null, error: { code: 'PGRST103' } },
        { data: [{ drink_id: 'd1', qualifies: false }], error: null, count: 25 },
      ],
    });
    expect(await listDrinksPage(client, { city: 'singapore', page: 9 })).toEqual({
      drinks: [],
      total: 25,
      pageCount: 2,
      page: 9,
    });
  });

  it('is empty before the view exists and throws other errors', async () => {
    const gone = createFakeSupabase({ drink_ranks: missing });
    expect((await listDrinksPage(gone.client, { city: 'singapore' })).total).toBe(0);
    const error = { code: '42703', message: 'column does not exist' };
    const broken = createFakeSupabase({ drink_ranks: { data: null, error } });
    await expect(listDrinksPage(broken.client, { city: 'singapore' })).rejects.toBe(error);
  });
});

describe('listDrinkFilterOptions', () => {
  it('lists each style and area with drinks once, for the city and base', async () => {
    const { client, calls } = createFakeSupabase({
      drink_ranks: ok([
        { style: 'other', area: 'Tiong Bahru' },
        { style: 'latte', area: null },
        { style: 'latte', area: 'Bugis' },
        { style: 'other', area: 'Bugis' },
      ]),
    });
    expect(await listDrinkFilterOptions(client, { city: 'singapore', base: 'matcha' })).toEqual({
      styles: ['latte', 'other'],
      areas: ['Bugis', 'Tiong Bahru'],
    });
    expect(filtersOn(calls, 'drink_ranks')).toEqual([
      ['city_slug', 'singapore'],
      ['base', 'matcha'],
    ]);
  });

  it('offers nothing before the view exists', async () => {
    const { client } = createFakeSupabase({ drink_ranks: missing });
    expect(await listDrinkFilterOptions(client, { city: 'singapore' })).toEqual({
      styles: [],
      areas: [],
    });
  });
});

describe('listLatestTasterDrinkReviews', () => {
  const ranked = () => ({
    drink_ranks: ranks(['d1']),
    ...hydration(['d1'], [ratingRow('d1', { taster_count: 1, taster_avg: 4 })]),
  });

  it('pairs the newest taster reviews with their drinks, one per person and drink', async () => {
    const { client } = createFakeSupabase({
      ...ranked(),
      latest_reviews: ok([
        reviewRow({ id: 'old', by_trusted_taster: true, created_at: '2026-11-01T00:00:00Z' }),
        reviewRow({ id: 'new', by_trusted_taster: true, created_at: '2026-11-06T00:00:00Z' }),
        reviewRow({ id: 'gone', by_trusted_taster: true, drink_id: 'unlisted' }),
      ]),
      public_profiles: ok([{ id: 'u1', display_name: 'Mei' }]),
    });
    const latest = await listLatestTasterDrinkReviews(client, { city: 'singapore', limit: 1 });
    expect(latest.map((l) => l.review.id)).toEqual(['new']);
    expect(latest[0].drink.name).toBe('Drink d1');
    expect(latest[0].review.reviewerName).toBe('Mei');
  });

  it('draws from ranked drinks only, taster first, then score, then count, never recency', async () => {
    const { client, calls } = createFakeSupabase({
      drink_ranks: ranks([]),
      latest_reviews: ok([]),
    });
    await listLatestTasterDrinkReviews(client, { city: 'singapore' });
    expect(filtersOn(calls, 'drink_ranks')).toEqual([
      ['city_slug', 'singapore'],
      ['qualifies', true],
    ]);
    expect(
      calls.filter((c) => c.table === 'drink_ranks' && c.method === 'order').map((c) => c.args[0])
    ).toEqual(['has_taster', 'rank_score', 'rank_count', 'name', 'drink_id']);
  });

  it('reads the per-person latest view and caps the read at the rail size', async () => {
    const { client, calls } = createFakeSupabase({ ...ranked(), latest_reviews: ok([]) });
    await listLatestTasterDrinkReviews(client, { city: 'singapore', limit: 6 });
    const reads = calls.filter((c) => c.table === 'latest_reviews');
    expect(reads).toContainEqual(expect.objectContaining({ method: 'limit', args: [6] }));
    expect(calls.some((c) => c.table === 'reviews')).toBe(false);
  });

  const taster = (id: string, tastedOn: string, createdAt: string) =>
    reviewRow({ id, by_trusted_taster: true, tasted_on: tastedOn, created_at: createdAt });

  it('puts the latest tasted first, however late it was entered, and breaks a tie by entry', async () => {
    const { client } = createFakeSupabase({
      ...ranked(),
      latest_reviews: ok([
        taster('old-post-entered-last', '2026-08-01', '2026-11-09T00:00:00Z'),
        taster('tie-earlier-entry', '2026-11-05', '2026-11-05T00:00:00Z'),
        taster('tie-later-entry', '2026-11-05', '2026-11-06T00:00:00Z'),
      ]),
      public_profiles: ok([{ id: 'u1', display_name: 'Mei' }]),
    });
    const latest = await listLatestTasterDrinkReviews(client, { city: 'singapore' });
    expect(latest.map((l) => l.review.id)).toEqual([
      'tie-later-entry',
      'tie-earlier-entry',
      'old-post-entered-last',
    ]);
  });

  it('orders by tasting date then entry before each batch is capped', async () => {
    const { client, calls } = createFakeSupabase({ ...ranked(), latest_reviews: ok([]) });
    await listLatestTasterDrinkReviews(client, { city: 'singapore' });
    const orders = calls.filter((c) => c.table === 'latest_reviews' && c.method === 'order');
    expect(orders.map((c) => c.args)).toEqual([
      ['tasted_on', { ascending: false }],
      ['created_at', { ascending: false }],
    ]);
  });

  it('returns [] when the city has no drinks', async () => {
    const { client } = createFakeSupabase({ drink_ranks: ranks([]) });
    expect(await listLatestTasterDrinkReviews(client, { city: 'singapore' })).toEqual([]);
  });

  it('returns [] when reviews table is missing', async () => {
    const { client } = createFakeSupabase({ ...ranked(), latest_reviews: missing });
    expect(await listLatestTasterDrinkReviews(client, { city: 'singapore' })).toEqual([]);
  });
});

describe('listCafeSitemapEntries', () => {
  it('lists approved cafés and their drinks, skipping merged ones', async () => {
    const { client, calls } = createFakeSupabase({
      cafes: ok([cafeRow()]),
      drinks: ok([drinkRow()]),
    });
    const entries = await listCafeSitemapEntries(client);
    expect(entries.map((e) => e.path)).toEqual([
      '/cafes/kurasu-bugis',
      '/cafes/kurasu-bugis/hojicha-latte',
    ]);
    expect(calls.some((c) => c.method === 'is' && c.args[0] === 'merged_into')).toBe(true);
  });

  it('returns [] before the migration is applied', async () => {
    const { client } = createFakeSupabase({ cafes: missing, drinks: missing });
    expect(await listCafeSitemapEntries(client)).toEqual([]);
  });

  it('reads every page past the 1000-row PostgREST cap and keeps each drink under its café', async () => {
    const full = Array.from({ length: 1000 }, (_, i) =>
      cafeRow({ id: `c${i}`, slug: `cafe-${i}` })
    );
    const { client, calls } = createFakeSupabase({
      cafes: [ok(full), ok([cafeRow({ id: 'last', slug: 'cafe-last' })])],
      drinks: [ok([drinkRow({ cafe_id: 'last', slug: 'late-drink' })])],
    });
    const entries = await listCafeSitemapEntries(client);
    expect(entries).toHaveLength(1002);
    expect(entries.at(-1)?.path).toBe('/cafes/cafe-last/late-drink');
    const ranges = calls.filter((c) => c.table === 'cafes' && c.method === 'range');
    expect(ranges.map((c) => c.args)).toEqual([
      [0, 999],
      [1000, 1999],
    ]);
  });
});
