import { describe, expect, it } from 'vitest';

import { createFakeSupabase } from '../../../../test/support/fake-supabase';
import {
  findCafeBySlug,
  findDrinkBySlugs,
  isMyCafe,
  isMyDrink,
  loadIsTrustedTaster,
  searchCafes,
  searchDrinks,
} from './cafes-search';

const CAFE_ROW = {
  id: 'c1',
  slug: 'matcha-bar',
  name: 'Matcha Bar',
  city_slug: 'singapore',
  area: null,
  address: null,
  lat: null,
  lng: null,
  instagram_handle: null,
  website_url: null,
  status: 'approved',
  merged_into: null,
};

describe('searchCafes', () => {
  it('searches approved and own pending cafés by name, skipping merged ones', async () => {
    const fake = createFakeSupabase({
      cafes: [
        { data: [CAFE_ROW], error: null },
        { data: [], error: null },
      ],
    });
    const found = await searchCafes(fake.client, '50%_off, bar');

    expect(found.map((c) => c.id)).toEqual(['c1']);
    expect(fake.calls).toContainEqual({
      table: 'cafes',
      method: 'ilike',
      args: ['name', '%50  off  bar%'],
    });
    expect(fake.calls).toContainEqual({
      table: 'cafes',
      method: 'in',
      args: ['status', ['approved', 'pending']],
    });
    expect(fake.calls).toContainEqual({
      table: 'cafes',
      method: 'is',
      args: ['merged_into', null],
    });
  });

  it('returns nothing while the table does not exist yet', async () => {
    const fake = createFakeSupabase({ cafes: { data: null, error: { code: '42P01' } } });
    await expect(searchCafes(fake.client, 'bar')).resolves.toEqual([]);
  });

  it('throws any other error', async () => {
    const error = { code: '500' };
    const fake = createFakeSupabase({ cafes: { data: null, error } });
    await expect(searchCafes(fake.client, 'bar')).rejects.toBe(error);
  });
});

describe('search term validation', () => {
  it('returns no cafés without a request for an empty term', async () => {
    const fake = createFakeSupabase({ cafes: { data: [CAFE_ROW], error: null } });
    await expect(searchCafes(fake.client, '   ')).resolves.toEqual([]);
    expect(fake.calls).toHaveLength(0);
  });

  it('rejects terms over 80 characters before any request', async () => {
    const fake = createFakeSupabase({ cafes: { data: [], error: null } });
    await expect(searchCafes(fake.client, 'a'.repeat(81))).rejects.toThrow();
    await expect(searchDrinks(fake.client, 'c1', 'a'.repeat(81))).rejects.toThrow();
    expect(fake.calls).toHaveLength(0);
  });
});

describe('searchDrinks', () => {
  it('lists a café’s drinks, filtered only when something was typed', async () => {
    const fake = createFakeSupabase({ drinks: { data: [], error: null } });
    await searchDrinks(fake.client, 'c1', '  ');
    expect(fake.calls.some((c) => c.method === 'ilike')).toBe(false);
    expect(fake.calls).toContainEqual({ table: 'drinks', method: 'eq', args: ['cafe_id', 'c1'] });

    await searchDrinks(fake.client, 'c1', 'latte');
    expect(fake.calls).toContainEqual({
      table: 'drinks',
      method: 'ilike',
      args: ['name', '%latte%'],
    });
  });

  it('returns nothing while the table does not exist yet and throws other errors', async () => {
    const missing = createFakeSupabase({ drinks: { data: null, error: { code: 'PGRST205' } } });
    await expect(searchDrinks(missing.client, 'c1', '')).resolves.toEqual([]);
    const error = { code: '500' };
    const broken = createFakeSupabase({ drinks: { data: null, error } });
    await expect(searchDrinks(broken.client, 'c1', '')).rejects.toBe(error);
  });
});

describe('loadIsTrustedTaster', () => {
  it('reads the badge from the public profile', async () => {
    const yes = createFakeSupabase({
      public_profiles: { data: { is_trusted_taster: true }, error: null },
    });
    await expect(loadIsTrustedTaster(yes.client, 'u1')).resolves.toBe(true);
    const none = createFakeSupabase({ public_profiles: { data: null, error: null } });
    await expect(loadIsTrustedTaster(none.client, 'u1')).resolves.toBe(false);
  });

  it('throws when the read fails, so a taster is never given the wrong form', async () => {
    const fake = createFakeSupabase({ public_profiles: { data: null, error: { code: 'x' } } });
    await expect(loadIsTrustedTaster(fake.client, 'u1')).rejects.toMatchObject({ code: 'x' });
  });
});

const DRINK_ROW = {
  id: 'd1',
  cafe_id: 'c1',
  slug: 'latte',
  name: 'Latte',
  base: 'matcha',
  style: 'latte',
  serving: 'hot',
  price: null,
  currency: 'SGD',
  photo_url: null,
  photo_credit: null,
  tea_product_id: null,
  status: 'approved',
  merged_into: null,
};

describe('city order', () => {
  it('lists the chosen city first, then the others', async () => {
    const jb = { ...CAFE_ROW, id: 'c2', city_slug: 'johor-bahru' };
    const fake = createFakeSupabase({
      cafes: [
        { data: [jb], error: null },
        { data: [CAFE_ROW], error: null },
      ],
    });

    const found = await searchCafes(fake.client, 'bar', 'johor-bahru');

    expect(found.map((c) => c.id)).toEqual(['c2', 'c1']);
    expect(fake.calls).toContainEqual({
      table: 'cafes',
      method: 'eq',
      args: ['city_slug', 'johor-bahru'],
    });
    expect(fake.calls).toContainEqual({
      table: 'cafes',
      method: 'neq',
      args: ['city_slug', 'johor-bahru'],
    });
  });
});

describe('looking up by slug', () => {
  it('finds a café, or nothing', async () => {
    const hit = createFakeSupabase({ cafes: { data: CAFE_ROW, error: null } });
    await expect(findCafeBySlug(hit.client, 'matcha-bar')).resolves.toMatchObject({ id: 'c1' });
    const miss = createFakeSupabase({ cafes: { data: null, error: null } });
    await expect(findCafeBySlug(miss.client, 'gone')).resolves.toBeNull();
  });

  it('finds a drink with its café', async () => {
    const fake = createFakeSupabase({
      cafes: { data: CAFE_ROW, error: null },
      drinks: { data: DRINK_ROW, error: null },
    });

    await expect(findDrinkBySlugs(fake.client, 'matcha-bar', 'latte')).resolves.toMatchObject({
      id: 'd1',
      cafeId: 'c1',
      cafe: { slug: 'matcha-bar', name: 'Matcha Bar' },
    });
  });
});

describe('what the viewer added', () => {
  it('asks the viewer’s own lists, since added_by is not readable', async () => {
    const fake = createFakeSupabase({
      my_cafes: { data: { id: 'c1' }, error: null },
      my_drinks: { data: null, error: null },
    });

    await expect(isMyCafe(fake.client, 'c1')).resolves.toBe(true);
    await expect(isMyDrink(fake.client, 'd1')).resolves.toBe(false);
  });
});
