import type { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createMigratedDb, readSupabaseFile } from '../support/supabase-db';

const SEED = readSupabaseFile('seed/20261229_cafes_and_drinks.sql');
const ADMIN = '11111111-1111-4111-8111-111111111111';

let db: PGlite;

const count = async (sql: string) => Number((await db.query<{ n: number }>(sql)).rows[0].n);
const cafes = () => count('select count(*)::int as n from public.cafes');
const drinks = () => count('select count(*)::int as n from public.drinks');

beforeAll(async () => {
  db = await createMigratedDb();
  await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, '{}')`, [
    ADMIN,
    'admin@example.com',
  ]);
  await db.query('update public.profiles set is_admin = true where id = $1', [ADMIN]);
}, 30_000);

afterAll(async () => {
  await db.close();
});

describe('cafés and drinks seed', () => {
  it('adds 19 cafés and 40 drinks, all pending', async () => {
    await db.exec(SEED);

    expect(await cafes()).toBe(19);
    expect(await drinks()).toBe(40);
    expect(
      await count(`select count(*)::int as n from public.cafes where status <> 'pending'`)
    ).toBe(0);
    expect(
      await count(`select count(*)::int as n from public.drinks where status <> 'pending'`)
    ).toBe(0);
  });

  it('prices Singapore drinks in SGD and Johor Bahru drinks in MYR', async () => {
    const byCity = await db.query<{ city_slug: string; currency: string; n: number }>(
      `select c.city_slug, d.currency, count(*)::int as n
       from public.drinks d join public.cafes c on c.id = d.cafe_id
       group by c.city_slug, d.currency order by c.city_slug`
    );
    expect(byCity.rows).toEqual([
      { city_slug: 'johor-bahru', currency: 'MYR', n: 12 },
      { city_slug: 'singapore', currency: 'SGD', n: 28 },
    ]);
  });

  it('shows anon none of them before approval', async () => {
    await db.exec('set role anon');
    try {
      expect(await cafes()).toBe(0);
      expect(await drinks()).toBe(0);
    } finally {
      await db.exec('reset role');
    }
  });

  it('adds nothing when run again', async () => {
    await db.exec(SEED);
    expect(await cafes()).toBe(19);
    expect(await drinks()).toBe(40);
  });

  it('adds nothing after the cafés are approved, and then anon sees them', async () => {
    await db.exec(`set request.jwt.claim.sub = '${ADMIN}'; set role authenticated;`);
    try {
      const pending = await db.query<{ id: string }>(
        `select id from public.cafes where status = 'pending'`
      );
      for (const { id } of pending.rows) {
        const ids = await db.query<{ id: string }>(
          `select id from public.drinks where cafe_id = $1 and status = 'pending'`,
          [id]
        );
        await db.query('select public.approve_cafe_with_drinks ($1, $2::uuid[])', [
          id,
          ids.rows.map((r) => r.id),
        ]);
      }
    } finally {
      await db.exec('reset role; reset request.jwt.claim.sub;');
    }

    await db.exec(SEED);
    expect(await cafes()).toBe(19);
    expect(await drinks()).toBe(40);
    expect(
      await count(`select count(*)::int as n from public.drinks where status <> 'approved'`)
    ).toBe(0);

    await db.exec('set role anon');
    try {
      expect(await cafes()).toBe(19);
      expect(await drinks()).toBe(40);
    } finally {
      await db.exec('reset role');
    }
  });
});

describe('cafés and drinks seed after a merge', () => {
  let merged: PGlite;

  beforeAll(async () => {
    merged = await createMigratedDb();
    await merged.query(
      `insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, '{}')`,
      [ADMIN, 'admin@example.com']
    );
    await merged.query('update public.profiles set is_admin = true where id = $1', [ADMIN]);
  }, 30_000);

  afterAll(async () => {
    await merged.close();
  });

  const total = async (table: 'cafes' | 'drinks') =>
    Number(
      (await merged.query<{ n: number }>(`select count(*)::int as n from public.${table}`)).rows[0]
        .n
    );

  it('adds nothing when a seeded café was merged into another and its drinks moved', async () => {
    await merged.exec(SEED);
    const keep = await merged.query<{ id: string }>(
      `insert into public.cafes (name, city_slug, area, status)
       values ('Kurasu Waterloo', 'singapore', 'Waterloo Street', 'approved') returning id`
    );
    const dup = await merged.query<{ id: string }>(
      `select id from public.cafes where name = 'Kurasu' and city_slug = 'singapore'`
    );
    await merged.exec(`set request.jwt.claim.sub = '${ADMIN}'; set role authenticated;`);
    try {
      await merged.query('select public.merge_cafe ($1, $2)', [dup.rows[0].id, keep.rows[0].id]);
    } finally {
      await merged.exec('reset role; reset request.jwt.claim.sub;');
    }
    const cafesBefore = await total('cafes');
    const drinksBefore = await total('drinks');

    await merged.exec(SEED);

    expect(await total('cafes')).toBe(cafesBefore);
    expect(await total('drinks')).toBe(drinksBefore);
  });
});
