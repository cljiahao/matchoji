import { describe, expect, it } from 'vitest';

import { createFakeSupabase } from '../../../../test/support/fake-supabase';
import { SEARCH_LIMIT, hasSearchableText, searchSite } from './site-search';

const ok = (data: unknown) => ({ data, error: null });

const cafeRow = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  slug: `cafe-${id}`,
  name: `Latte House ${id}`,
  city_slug: 'singapore',
  area: null,
  address: null,
  lat: null,
  lng: null,
  instagram_handle: null,
  website_url: null,
  status: 'approved',
  merged_into: null,
  ...over,
});

const drinkRow = (id: string, cafeId: string) => ({
  id,
  cafe_id: cafeId,
  slug: `drink-${id}`,
  name: `Hojicha latte ${id}`,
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

describe('searchSite', () => {
  it('returns matching cafés and drinks with scores, approved and unmerged only, bounded', async () => {
    const { client, calls } = createFakeSupabase({
      cafes: [ok([cafeRow('c1')]), ok([cafeRow('c1')])],
      drink_ranks: ok([{ drink_id: 'd1', cafe_id: 'c1' }]),
      drinks: ok([drinkRow('d1', 'c1')]),
      cafe_photos: ok([]),
      cafe_ratings: ok([]),
      drink_ratings: ok([]),
    });

    const found = await searchSite(client, 'latte');

    expect(found.cafes.map((c) => c.slug)).toEqual(['cafe-c1']);
    expect(found.drinks.map((d) => [d.slug, d.cafe.slug])).toEqual([['drink-d1', 'cafe-c1']]);
    // The drinks' café lookup carries the same filters, so read the ones chained onto the name
    // search itself.
    const at = calls.findIndex((c) => c.table === 'cafes' && c.method === 'ilike');
    expect(calls[at].args).toEqual(['name', '%latte%']);
    expect(calls.slice(at + 1, at + 3).map((c) => [c.method, ...c.args])).toEqual([
      ['eq', 'status', 'approved'],
      ['is', 'merged_into', null],
    ]);
    expect(calls.filter((c) => c.table === 'cafes')).toEqual(
      expect.arrayContaining([expect.objectContaining({ method: 'limit', args: [SEARCH_LIMIT] })])
    );
  });

  // drink_ranks holds only live drinks at listed cafés (pinned against Postgres in test/db), so
  // the limit cannot be used up by drinks that would be dropped afterwards.
  it('takes its limited drink matches from the view that already filters by café', async () => {
    const { client, calls } = createFakeSupabase({
      cafes: ok([]),
      drink_ranks: ok([]),
    });
    await searchSite(client, 'latte');
    expect(calls.filter((c) => c.table === 'drink_ranks')).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ method: 'ilike', args: ['name', '%latte%'] }),
        expect.objectContaining({ method: 'limit', args: [SEARCH_LIMIT] }),
      ])
    );
    expect(calls.filter((c) => c.table === 'drinks')).toEqual([]);
  });

  it('asks only for approved, unmerged cafés when checking where the drinks are', async () => {
    const { client, calls } = createFakeSupabase({
      cafes: ok([]),
      drink_ranks: ok([{ drink_id: 'd1', cafe_id: 'gone' }]),
      cafe_photos: ok([]),
      cafe_ratings: ok([]),
    });

    expect((await searchSite(client, 'latte')).drinks).toEqual([]);

    // The café name search has the same filters, so read the ones chained onto this lookup.
    const at = calls.findIndex((c) => c.table === 'cafes' && c.method === 'in');
    expect(calls[at].args).toEqual(['id', ['gone']]);
    expect(calls.slice(at + 1, at + 3).map((c) => [c.method, ...c.args])).toEqual([
      ['eq', 'status', 'approved'],
      ['is', 'merged_into', null],
    ]);
  });

  it('escapes wildcards so they match themselves', async () => {
    const { client, calls } = createFakeSupabase({ cafes: ok([]), drink_ranks: ok([]) });
    await searchSite(client, '100%_a\\b*');
    const [term] = calls.filter((c) => c.method === 'ilike').map((c) => c.args[1]);
    expect(term).toBe('%100\\%\\_a\\\\b%');
  });

  it.each(['', '   ', '%', '_*', '()'])('reads nothing for %j', async (q) => {
    const { client, calls } = createFakeSupabase({});
    expect(await searchSite(client, q)).toEqual({ cafes: [], drinks: [] });
    expect(calls).toEqual([]);
    expect(hasSearchableText(q)).toBe(false);
  });

  it('returns nothing before the café tables exist, and throws other errors', async () => {
    const missing = { data: null, error: { code: '42P01' } };
    const { client } = createFakeSupabase({ cafes: missing, drink_ranks: missing });
    expect(await searchSite(client, 'latte')).toEqual({ cafes: [], drinks: [] });

    const broken = createFakeSupabase({
      cafes: { data: null, error: { code: '500' } },
      drink_ranks: ok([]),
    });
    await expect(searchSite(broken.client, 'latte')).rejects.toEqual({ code: '500' });
    expect(SEARCH_LIMIT).toBeLessThanOrEqual(50);
  });
});
