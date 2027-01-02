import { describe, expect, it } from 'vitest';

import { createFakeSupabase } from '../../../../test/support/fake-supabase';
import { listCafePhotos } from './cafe-photos';
import { getCafePage, listCafes } from './cafes-service';

const BASE = 'https://x.supabase.co/storage/v1/object/public/product-images/';
const ok = (data: unknown) => ({ data, error: null });
const missing = { data: null, error: { code: 'PGRST205', message: 'no table' } };

const cafeRow = (id: string) => ({
  id,
  slug: `cafe-${id}`,
  name: `Cafe ${id}`,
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
const photoRow = { cafe_id: 'c1', path: 'cafes/c1/a.jpg', credit: 'foodcnl' };
const photo = { url: `${BASE}cafes/c1/a.jpg`, credit: 'foodcnl' };

function fake(results: Parameters<typeof createFakeSupabase>[0]) {
  const built = createFakeSupabase(results);
  Object.assign(built.client, {
    storage: {
      from: (bucket: string) => ({
        getPublicUrl: (path: string) => ({
          data: { publicUrl: BASE.replace('product-images', bucket) + path },
        }),
      }),
    },
  });
  return built;
}

const pageTables = { cafes: ok(cafeRow('c1')), drinks: ok([]), cafe_ratings: ok(null) };

describe('café photos on the café page', () => {
  it('carries the photo and credit', async () => {
    const { client } = fake({ ...pageTables, cafe_photos: ok([photoRow]) });
    expect(await getCafePage(client, 'cafe-c1')).toMatchObject({ kind: 'found', photo });
  });

  it.each([
    ['there is none', ok([])],
    ['the table is missing', missing],
  ])('carries none when %s', async (_, result) => {
    const { client } = fake({ ...pageTables, cafe_photos: result });
    expect(await getCafePage(client, 'cafe-c1')).toMatchObject({ kind: 'found', photo: null });
  });
});

describe('café photos on lists', () => {
  const listTables = { cafes: ok([cafeRow('c1'), cafeRow('c2')]), cafe_ratings: ok([]) };

  it('reads them in one batch', async () => {
    const { client, calls } = fake({ ...listTables, cafe_photos: ok([photoRow]) });
    const cafes = await listCafes(client, { city: 'singapore' });
    expect(cafes.map((c) => c.photo)).toEqual([photo, null]);
    expect(calls.filter((c) => c.table === 'cafe_photos' && c.method === 'in')).toEqual([
      expect.objectContaining({ args: ['cafe_id', ['c1', 'c2']] }),
    ]);
  });

  it('still lists every café while the table is missing', async () => {
    const { client } = fake({ ...listTables, cafe_photos: missing });
    const cafes = await listCafes(client, { city: 'singapore' });
    expect(cafes.map((c) => c.photo)).toEqual([null, null]);
  });

  it('reports any other failure', async () => {
    const { client } = fake({ cafe_photos: { data: null, error: { code: '42501' } } });
    await expect(listCafePhotos(client, ['c1'])).rejects.toMatchObject({ code: '42501' });
  });

  it('asks nothing for no cafés', async () => {
    const { client, calls } = fake({});
    expect(await listCafePhotos(client, [])).toEqual(new Map());
    expect(calls).toHaveLength(0);
  });
});
