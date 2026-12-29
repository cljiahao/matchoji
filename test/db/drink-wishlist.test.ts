import type { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createMigratedDb, readSupabaseFile } from '../support/supabase-db';

const ADMIN = '11111111-1111-4111-8111-111111111111';
const ALICE = '22222222-2222-4222-8222-222222222222';
const BOB = '33333333-3333-4333-8333-333333333333';
const CARA = '55555555-5555-4555-8555-555555555555';
const TASTER = '44444444-4444-4444-8444-444444444444';
const POST = 'https://www.instagram.com/p/abc123';

let db: PGlite;

async function as<T>(id: string | null, run: () => Promise<T>): Promise<T> {
  await db.exec(
    id ? `set request.jwt.claim.sub = '${id}'; set role authenticated;` : 'set role anon;'
  );
  try {
    return await run();
  } finally {
    await db.exec('reset role; reset request.jwt.claim.sub;');
  }
}

const rows = async <T>(sql: string, params: unknown[] = []) =>
  (await db.query<T>(sql, params)).rows;

const call = (who: string | null, sql: string, params: unknown[] = []) =>
  as(who, () => db.query(sql, params));

let counter = 0;
const unique = (label: string) => `${label} ${++counter}`;

const cafe = async (opts: { status?: string; area?: string | null; city?: string } = {}) =>
  (
    await rows<{ id: string }>(
      `insert into public.cafes (name, city_slug, area, status) values ($1, $2, $3, $4) returning id`,
      [unique('Cafe'), opts.city ?? 'singapore', opts.area ?? null, opts.status ?? 'approved']
    )
  )[0].id;

const drink = async (
  cafeId: string,
  opts: { status?: string; name?: string; price?: number | null; addedBy?: string } = {}
) =>
  (
    await rows<{ id: string }>(
      `insert into public.drinks (cafe_id, name, base, style, serving, status, price, added_by)
       values ($1, $2, 'hojicha', 'latte', 'both', $3, $4, $5) returning id`,
      [
        cafeId,
        opts.name ?? unique('Hojicha Latte'),
        opts.status ?? 'approved',
        opts.price ?? null,
        opts.addedBy ?? null,
      ]
    )
  )[0].id;

const save = (who: string, drinkId: string, userId = who) =>
  call(who, 'insert into public.drink_wishlist (user_id, drink_id) values ($1, $2)', [
    userId,
    drinkId,
  ]);

const rate = (who: string, drinkId: string, stars: number) =>
  call(
    who,
    `insert into public.reviews (user_id, drink_id, stars, instagram_url)
     values ($1, $2, $3, $4)`,
    [who, drinkId, stars, who === TASTER ? POST : null]
  );

const savedBy = async (userId: string) =>
  (
    await rows<{ drink_id: string }>(
      'select drink_id from public.drink_wishlist where user_id = $1 order by created_at, drink_id',
      [userId]
    )
  ).map((r) => r.drink_id);

beforeAll(async () => {
  db = await createMigratedDb();
  for (const id of [ADMIN, ALICE, BOB, CARA, TASTER])
    await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, '{}')`, [
      id,
      `${id.slice(0, 4)}@example.com`,
    ]);
  await db.query('update public.profiles set is_admin = true where id = $1', [ADMIN]);
  await call(ADMIN, 'select public.set_trusted_taster ($1, true)', [TASTER]);
}, 30_000);

afterAll(async () => {
  await db.close();
});

describe('drink_wishlist access', () => {
  it('lets a person save, read and remove their own, and logs it', async () => {
    const d = await drink(await cafe());
    await save(ALICE, d);
    const mine = await call(ALICE, 'select drink_id from public.drink_wishlist');
    expect(mine.rows).toContainEqual({ drink_id: d });
    await call(ALICE, 'delete from public.drink_wishlist where drink_id = $1', [d]);
    expect(await savedBy(ALICE)).not.toContain(d);
    expect(
      await rows(
        `select action from public.audit_log
         where table_name = 'drink_wishlist' and coalesce(new_row, old_row) ->> 'drink_id' = $1
         order by action`,
        [d]
      )
    ).toEqual([{ action: 'DELETE' }, { action: 'INSERT' }]);
  });

  it("hides another person's rows and refuses adding or deleting them", async () => {
    const d = await drink(await cafe());
    await save(ALICE, d);
    const seen = await call(BOB, 'select 1 from public.drink_wishlist where drink_id = $1', [d]);
    expect(seen.rows).toEqual([]);
    await expect(save(BOB, d, CARA)).rejects.toThrow(/row-level security/);
    const gone = await call(BOB, 'delete from public.drink_wishlist where drink_id = $1', [d]);
    expect(gone.affectedRows).toBe(0);
    expect(await savedBy(ALICE)).toContain(d);
  });

  it('gives visitors nothing and nobody an update', async () => {
    await expect(call(null, 'select 1 from public.drink_wishlist')).rejects.toThrow(
      /permission denied/
    );
    await expect(
      call(ALICE, 'update public.drink_wishlist set created_at = now()')
    ).rejects.toThrow(/permission denied/);
  });

  it('refuses a pending, rejected or merged drink and a drink at an unlisted café', async () => {
    const listed = await cafe();
    const pending = await drink(listed, { status: 'pending', addedBy: ALICE });
    const rejected = await drink(listed, { status: 'rejected' });
    const keep = await drink(listed);
    const merged = await drink(listed);
    await call(ADMIN, 'select public.merge_drink ($1, $2)', [merged, keep]);
    const atPendingCafe = await drink(await cafe({ status: 'pending' }));
    const atRejectedCafe = await drink(await cafe({ status: 'rejected' }));
    for (const d of [pending, rejected, merged, atPendingCafe, atRejectedCafe])
      await expect(save(ALICE, d)).rejects.toThrow(/row-level security/);
  });

  it('goes with the drink and with the account', async () => {
    const d = await drink(await cafe());
    await save(ALICE, d);
    await db.query('delete from public.drinks where id = $1', [d]);
    expect(await savedBy(ALICE)).not.toContain(d);

    const leaver = '66666666-6666-4666-8666-666666666666';
    await db.query(
      `insert into auth.users (id, email, raw_user_meta_data) values ($1, 'l@example.com', '{}')`,
      [leaver]
    );
    await save(leaver, await drink(await cafe()));
    await call(leaver, 'select public.delete_my_account ()');
    expect(await savedBy(leaver)).toEqual([]);
  });
});

describe('merging drinks', () => {
  it('moves saved rows to the survivor without duplicating', async () => {
    const c = await cafe();
    const keep = await drink(c);
    const dup = await drink(c);
    await save(BOB, dup);
    await save(CARA, keep);
    await save(CARA, dup);

    await call(ADMIN, 'select public.merge_drink ($1, $2)', [dup, keep]);

    expect(await savedBy(BOB)).toContain(keep);
    expect((await savedBy(CARA)).filter((id) => id === keep || id === dup)).toEqual([keep]);
    expect(await savedBy(BOB)).not.toContain(dup);
  });

  it('carries saved rows through a café merge', async () => {
    const survivor = await cafe();
    const dupCafe = await cafe();
    const keep = await drink(survivor, { name: 'Same Cup' });
    const clash = await drink(dupCafe, { name: 'Same Cup' });
    const moved = await drink(dupCafe);
    await save(ALICE, clash);
    await save(ALICE, moved);

    await call(ADMIN, 'select public.merge_cafe ($1, $2)', [dupCafe, survivor]);

    const saved = await savedBy(ALICE);
    expect(saved).toEqual(expect.arrayContaining([keep, moved]));
    expect(saved).not.toContain(clash);
  });
});

describe('rating a saved drink', () => {
  it("removes the rater's saved row only, and it can be saved again", async () => {
    const d = await drink(await cafe());
    await save(ALICE, d);
    await save(BOB, d);

    await rate(ALICE, d, 4);
    expect(await savedBy(ALICE)).not.toContain(d);
    expect(await savedBy(BOB)).toContain(d);

    await save(ALICE, d);
    expect(await savedBy(ALICE)).toContain(d);
  });

  it('saves the rating when nothing was saved', async () => {
    const d = await drink(await cafe());
    await expect(rate(ALICE, d, 4)).resolves.toBeDefined();
    expect(await rows('select 1 from public.reviews where drink_id = $1', [d])).toHaveLength(1);
  });

  it('saves the rating even when the removal fails', async () => {
    const d = await drink(await cafe());
    await save(ALICE, d);
    await db.exec(`
      create function public.refuse_delete () returns trigger language plpgsql as $$
      begin raise exception 'no'; end; $$;
      create trigger refuse_delete before delete on public.drink_wishlist
      for each row execute function public.refuse_delete ();
    `);
    try {
      await rate(ALICE, d, 5);
    } finally {
      await db.exec('drop trigger refuse_delete on public.drink_wishlist;');
    }
    expect(await rows('select 1 from public.reviews where drink_id = $1', [d])).toHaveLength(1);
    expect(await savedBy(ALICE)).toContain(d);
  });
});

describe('drink_ranks list order', () => {
  const ORDER = `
    select name, area, qualifies from public.drink_ranks
    where city_slug = 'johor-bahru'
    order by qualifies desc, has_taster desc, list_score desc, list_count desc,
      list_priced desc, name, drink_id`;

  beforeAll(async () => {
    const east = await cafe({ city: 'johor-bahru', area: 'East' });
    const west = await cafe({ city: 'johor-bahru', area: 'West' });
    const add = (name: string, cafeId: string, price: number | null = null) =>
      drink(cafeId, { name, price });
    await rate(TASTER, await add('Taster three', east), 3);
    const three = await add('Community five', west);
    for (const who of [ALICE, BOB, CARA]) await rate(who, three, 5);
    await rate(ALICE, await add('Z one rating unpriced', west), 5);
    await rate(ALICE, await add('Y one rating priced', west, 12), 1);
    await add('B unrated priced', east, 9);
    await add('A unrated unpriced', east);
    await add('C unrated priced', west, 20);
  });

  it('puts qualifying drinks first, then priced ones, then by name', async () => {
    const list = await rows<{ name: string; qualifies: boolean }>(ORDER);
    expect(list.map((d) => d.name)).toEqual([
      'Taster three',
      'Community five',
      'B unrated priced',
      'C unrated priced',
      'Y one rating priced',
      'A unrated unpriced',
      'Z one rating unpriced',
    ]);
    expect(list.map((d) => d.qualifies)).toEqual([true, true, false, false, false, false, false]);
  });

  it('can be filtered by area', async () => {
    const east = await rows<{ name: string }>(
      `select name from public.drink_ranks where city_slug = 'johor-bahru' and area = 'East'
       order by name`
    );
    expect(east.map((d) => d.name)).toEqual([
      'A unrated unpriced',
      'B unrated priced',
      'Taster three',
    ]);
  });

  it('stays readable by visitors', async () => {
    const seen = await call(null, 'select area, list_score from public.drink_ranks limit 1');
    expect(seen.rows).toHaveLength(1);
  });
});

describe('the migration', () => {
  it('is safe to run twice', async () => {
    await expect(
      db.exec(readSupabaseFile('migrations/20261230000000_drink_wishlist.sql'))
    ).resolves.toBeDefined();
  });
});
