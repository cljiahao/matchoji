import type { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createMigratedDb, readSupabaseFile } from '../support/supabase-db';

const ADMIN = '11111111-1111-4111-8111-111111111111';
const ALICE = '22222222-2222-4222-8222-222222222222';
const BOB = '33333333-3333-4333-8333-333333333333';
const MIGRATION = 'migrations/20261113000000_admin_seeding.sql';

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

const cafe = async (
  opts: { status?: string; name?: string; area?: string; addedBy?: string } = {}
) =>
  (
    await rows<{ id: string }>(
      `insert into public.cafes (name, city_slug, area, status, added_by)
       values ($1, 'singapore', $2, $3, $4) returning id`,
      [
        opts.name ?? unique('Seed Cafe'),
        opts.area ?? null,
        opts.status ?? 'pending',
        // Null unless a test reads the notice, so the daily cap never trips.
        opts.addedBy ?? null,
      ]
    )
  )[0].id;

const drink = async (
  cafeId: string,
  opts: {
    status?: string;
    name?: string;
    style?: string;
    serving?: string;
    addedBy?: string;
  } = {}
) =>
  (
    await rows<{ id: string }>(
      `insert into public.drinks (cafe_id, name, base, style, serving, price, status, added_by)
       values ($1, $2, 'hojicha', $3, $4, 6, $5, $6) returning id`,
      [
        cafeId,
        opts.name ?? unique('Seed Latte'),
        opts.style ?? 'latte',
        opts.serving ?? 'hot',
        opts.status ?? 'pending',
        opts.addedBy ?? null,
      ]
    )
  )[0].id;

const row = async (table: 'cafes' | 'drinks', id: string) =>
  (await rows<Record<string, unknown>>(`select * from public.${table} where id = $1`, [id]))[0];

const approveAll = (who: string | null, cafeId: string, drinks: string[]) =>
  call(who, 'select public.approve_cafe_with_drinks ($1, $2::uuid[])', [cafeId, drinks]);
const review = (who: string | null, cafeId: string, decision: string, note: string | null) =>
  call(who, 'select public.review_cafe ($1, $2, $3)', [cafeId, decision, note]);
const update = (who: string | null, what: 'cafe' | 'drink', id: string, fields: object) =>
  call(who, `select public.update_${what} ($1, $2::jsonb)`, [id, JSON.stringify(fields)]);

const notices = (column: 'cafe_id' | 'drink_id', id: string) =>
  rows<{ user_id: string; body: string }>(
    `select user_id, body from public.notifications where ${column} = $1`,
    [id]
  );

beforeAll(async () => {
  db = await createMigratedDb();
  for (const id of [ADMIN, ALICE, BOB])
    await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, '{}')`, [
      id,
      `${id.slice(0, 4)}@example.com`,
    ]);
  await db.query('update public.profiles set is_admin = true where id = $1', [ADMIN]);
}, 30_000);

afterAll(async () => {
  await db.close();
});

describe('approve_cafe_with_drinks', () => {
  it('approves the café and the named drinks, and tells both adders', async () => {
    const c = await cafe({ addedBy: ALICE });
    const a = await drink(c, { addedBy: BOB });
    const b = await drink(c);
    await approveAll(ADMIN, c, [a, b]);

    expect((await row('cafes', c)).status).toBe('approved');
    expect((await row('drinks', a)).status).toBe('approved');
    expect((await row('drinks', b)).status).toBe('approved');
    expect((await notices('cafe_id', c))[0].user_id).toBe(ALICE);
    expect((await notices('drink_id', a))[0].user_id).toBe(BOB);
    const logged = await rows<{ actor_id: string }>(
      `select actor_id from public.audit_log
       where table_name = 'drinks' and action = 'UPDATE' and new_row ->> 'id' = $1`,
      [a]
    );
    expect(logged.at(-1)?.actor_id).toBe(ADMIN);
  });

  it('leaves a drink it was not given in the queue', async () => {
    const c = await cafe();
    const seen = await drink(c);
    const late = await drink(c);
    await approveAll(ADMIN, c, [seen]);
    expect((await row('drinks', late)).status).toBe('pending');
  });

  it('refuses anyone but an admin', async () => {
    const c = await cafe();
    await expect(approveAll(ALICE, c, [])).rejects.toThrow(/Only admins/);
    await expect(approveAll(null, c, [])).rejects.toThrow(/permission denied/);
    expect((await row('cafes', c)).status).toBe('pending');
  });

  it('changes nothing when one drink cannot be approved', async () => {
    const c = await cafe();
    const good = await drink(c);
    const elsewhere = await drink(await cafe());
    await expect(approveAll(ADMIN, c, [good, elsewhere])).rejects.toThrow(/no longer waiting/);
    expect((await row('cafes', c)).status).toBe('pending');
    expect((await row('drinks', good)).status).toBe('pending');
    expect(await notices('cafe_id', c)).toEqual([]);
  });

  it('refuses a café that was already reviewed', async () => {
    const c = await cafe({ status: 'approved' });
    await expect(approveAll(ADMIN, c, [])).rejects.toThrow(/no longer waiting/);
  });
});

describe('review_cafe', () => {
  it('rejects the pending drinks too, sending each adder the reason', async () => {
    const c = await cafe();
    const waiting = await drink(c, { name: 'Waiting Latte', addedBy: BOB });
    await review(ADMIN, c, 'rejected', 'Closed down');

    expect(await row('drinks', waiting)).toMatchObject({
      status: 'rejected',
      review_note: 'Closed down',
    });
    expect(await notices('drink_id', waiting)).toEqual([
      { user_id: BOB, body: 'Waiting Latte was not added: Closed down' },
    ]);
  });

  it('leaves approved drinks alone and does not touch drinks on approval', async () => {
    const c = await cafe({ status: 'approved' });
    const live = await drink(c, { status: 'approved' });
    await review(ADMIN, c, 'rejected', 'Moved');
    expect((await row('drinks', live)).status).toBe('approved');

    const other = await cafe();
    const waiting = await drink(other);
    await review(ADMIN, other, 'approved', null);
    expect((await row('drinks', waiting)).status).toBe('pending');
  });

  it('still refuses anyone but an admin', async () => {
    const c = await cafe();
    await expect(review(ALICE, c, 'rejected', 'x')).rejects.toThrow(/Only admins/);
    await expect(review(null, c, 'rejected', 'x')).rejects.toThrow(/permission denied/);
  });
});

describe('a pending slug follows its name', () => {
  it('rebuilds a pending café and drink slug on rename, numbering around a taken one', async () => {
    await cafe({ name: 'Hojicha House', status: 'approved' });
    const c = await cafe({ name: 'Typo Haus' });
    // The live café keeps the plain slug, so an area tells the two apart.
    await update(ADMIN, 'cafe', c, { name: 'Hojicha House', area: 'Bugis' });
    expect((await row('cafes', c)).slug).toBe('hojicha-house-bugis');

    const d = await drink(c, { name: 'Latet' });
    await update(ADMIN, 'drink', d, { name: 'Latte' });
    expect((await row('drinks', d)).slug).toBe('latte');
  });

  it('does not number a slug against itself', async () => {
    const c = await cafe({ name: 'Case Only' });
    await update(ADMIN, 'cafe', c, { name: 'CASE ONLY' });
    expect((await row('cafes', c)).slug).toBe('case-only');
  });

  it('keeps an approved slug through a rename', async () => {
    const c = await cafe({ name: 'Posted Cafe', status: 'approved' });
    const d = await drink(c, { name: 'Posted Latte', status: 'approved' });
    await update(ADMIN, 'cafe', c, { name: 'Renamed Cafe' });
    await update(ADMIN, 'drink', d, { name: 'Renamed Latte' });
    expect((await row('cafes', c)).slug).toBe('posted-cafe');
    expect((await row('drinks', d)).slug).toBe('posted-latte');
  });
});

describe('update_cafe city', () => {
  it('moves a pending café and re-prices its drinks in the new currency', async () => {
    const c = await cafe();
    const d = await drink(c);
    await update(ADMIN, 'cafe', c, { city_slug: 'johor-bahru' });
    expect((await row('cafes', c)).city_slug).toBe('johor-bahru');
    expect((await row('drinks', d)).currency).toBe('MYR');
  });

  it('refuses a reviewed café, an unknown city and a non-admin', async () => {
    const live = await cafe({ status: 'approved' });
    await expect(update(ADMIN, 'cafe', live, { city_slug: 'johor-bahru' })).rejects.toThrow(
      /cannot be changed after review/
    );
    const c = await cafe();
    await expect(update(ADMIN, 'cafe', c, { city_slug: 'tokyo' })).rejects.toThrow(/not listed/);
    await expect(update(ALICE, 'cafe', c, { city_slug: 'johor-bahru' })).rejects.toThrow(
      /Only admins/
    );
    await expect(update(null, 'cafe', c, { city_slug: 'johor-bahru' })).rejects.toThrow(
      /permission denied/
    );
  });
});

describe('no iced_latte style', () => {
  it('converts existing rows to an iced latte, then refuses the old style, safely twice', async () => {
    const c = await cafe({ status: 'approved' });
    await db.exec(`
      alter table public.drinks drop constraint drinks_style_check;
      alter table public.drinks add constraint drinks_style_check
        check (style in ('latte', 'straight', 'iced_latte', 'float', 'other'));
    `);
    const hot = await drink(c, { style: 'iced_latte', serving: 'hot' });
    const both = await drink(c, { style: 'iced_latte', serving: 'both' });
    const float = await drink(c, { style: 'float', serving: 'both' });

    await db.exec(readSupabaseFile(MIGRATION));
    await db.exec(readSupabaseFile(MIGRATION));

    for (const id of [hot, both])
      expect(await row('drinks', id)).toMatchObject({ style: 'latte', serving: 'iced' });
    expect(await row('drinks', float)).toMatchObject({ style: 'float', serving: 'both' });
    await expect(drink(c, { style: 'iced_latte' })).rejects.toThrow(/drinks_style_check/);
    await expect(update(ADMIN, 'drink', float, { style: 'iced_latte' })).rejects.toThrow(
      /not allowed/
    );
  });
});
