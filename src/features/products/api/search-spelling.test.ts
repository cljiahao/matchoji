import { describe, expect, it } from 'vitest';

import { createIlikeSupabase } from '../../../../test/support/ilike-supabase';
import { listProducts } from './products-service';

const tea = (id: string, name: string) => ({
  id,
  name,
  brand: 'Ippodo',
  category: 'hojicha',
  review_count: 0,
  avg_stars: null,
});

const client = () =>
  createIlikeSupabase({
    catalogue_teas: [tea('t1', 'Houjicha Latte'), tea('t2', 'Hojicha Latte'), tea('t3', 'Sencha')],
  });

const search = async (q: string) =>
  (await listProducts(client(), { q, sort: 'top' })).products.map((p) => p.name).sort();

describe('tea search spelling', () => {
  it.each(['hojicha', 'Houjicha', 'hōjicha', 'HŌJICHA latte'])(
    'finds both spellings for %j',
    async (q) => {
      expect(await search(q)).toEqual(['Hojicha Latte', 'Houjicha Latte']);
    }
  );

  it.each(['%', '_', '*', ',', '(', ')'])('treats %j as a separator, not syntax', async (c) => {
    const db = createIlikeSupabase({ catalogue_teas: [tea('t4', 'Hojicha-Latte')] });
    const found = await listProducts(db, { q: `Hojicha${c}Latte`, sort: 'top' });
    expect(found.products).toEqual([]);
  });
});
