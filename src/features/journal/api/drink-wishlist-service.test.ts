import { describe, expect, it } from 'vitest';

import { createFakeSupabase } from '../../../../test/support/fake-supabase';
import {
  addSavedDrink,
  listSavedDrinkIds,
  listSavedDrinks,
  removeSavedDrink,
} from './drink-wishlist-service';

const ok = (data: unknown) => ({ data, error: null });
const missing = { data: null, error: { code: 'PGRST205', message: 'missing' } };

const drinkRow = (id: string) => ({
  id,
  cafe_id: 'c1',
  slug: id,
  name: id,
  base: 'hojicha',
  style: 'latte',
  serving: 'both',
  price: null,
  currency: 'SGD',
  photo_url: null,
  photo_credit: null,
  tea_product_id: null,
  status: 'approved',
  merged_into: null,
});

const hydration = (ids: string[]) => ({
  drinks: ok(ids.map(drinkRow)),
  cafes: ok([{ id: 'c1', slug: 'kurasu', name: 'Kurasu', area: null, city_slug: 'singapore' }]),
  drink_ratings: ok([]),
});

describe('listSavedDrinks', () => {
  it('keeps the newest-saved order and drops drinks no longer listed', async () => {
    const { client, calls } = createFakeSupabase({
      drink_wishlist: ok([{ drink_id: 'd3' }, { drink_id: 'd1' }, { drink_id: 'd2' }]),
      drink_ranks: ok([{ drink_id: 'd2' }, { drink_id: 'd3' }]),
      ...hydration(['d2', 'd3']),
    });
    const list = await listSavedDrinks(client, 'u1');
    expect(list.map((d) => d.id)).toEqual(['d3', 'd2']);
    expect(calls).toContainEqual({
      table: 'drink_wishlist',
      method: 'order',
      args: ['created_at', { ascending: false }],
    });
    expect(calls.some((c) => c.table === 'drink_ranks' && c.method === 'eq')).toBe(false);
  });

  it('can be limited to one city', async () => {
    const { client, calls } = createFakeSupabase({
      drink_wishlist: ok([{ drink_id: 'd1' }]),
      drink_ranks: ok([]),
    });
    expect(await listSavedDrinks(client, 'u1', { city: 'johor-bahru' })).toEqual([]);
    expect(calls).toContainEqual({
      table: 'drink_ranks',
      method: 'eq',
      args: ['city_slug', 'johor-bahru'],
    });
  });

  it('rejects an unknown city before reading', async () => {
    const { client, calls } = createFakeSupabase({});
    await expect(listSavedDrinks(client, 'u1', { city: 'tokyo' as never })).rejects.toThrow();
    expect(calls).toEqual([]);
  });

  it('is empty before the table or view exists', async () => {
    const noTable = createFakeSupabase({ drink_wishlist: missing });
    expect(await listSavedDrinks(noTable.client, 'u1')).toEqual([]);
    expect(await listSavedDrinkIds(noTable.client, 'u1')).toEqual([]);
    const noView = createFakeSupabase({
      drink_wishlist: ok([{ drink_id: 'd1' }]),
      drink_ranks: missing,
    });
    expect(await listSavedDrinks(noView.client, 'u1')).toEqual([]);
  });

  it('throws other read errors', async () => {
    const error = new Error('down');
    const list = createFakeSupabase({ drink_wishlist: { data: null, error } });
    await expect(listSavedDrinks(list.client, 'u1')).rejects.toBe(error);
    const view = createFakeSupabase({
      drink_wishlist: ok([{ drink_id: 'd1' }]),
      drink_ranks: { data: null, error },
    });
    await expect(listSavedDrinks(view.client, 'u1')).rejects.toBe(error);
  });
});

describe('adding and removing', () => {
  it('upserts ignoring a duplicate, and deletes by user and drink', async () => {
    const { client, calls } = createFakeSupabase({ drink_wishlist: ok(null) });
    await addSavedDrink(client, 'u1', 'd1');
    await removeSavedDrink(client, 'u1', 'd1');
    expect(calls).toContainEqual({
      table: 'drink_wishlist',
      method: 'upsert',
      args: [
        { user_id: 'u1', drink_id: 'd1' },
        { onConflict: 'user_id,drink_id', ignoreDuplicates: true },
      ],
    });
    expect(calls).toContainEqual({
      table: 'drink_wishlist',
      method: 'eq',
      args: ['drink_id', 'd1'],
    });
  });

  it('throws refused writes', async () => {
    const error = new Error('rls');
    const { client } = createFakeSupabase({ drink_wishlist: { data: null, error } });
    await expect(addSavedDrink(client, 'u1', 'd1')).rejects.toBe(error);
    await expect(removeSavedDrink(client, 'u1', 'd1')).rejects.toBe(error);
  });
});
