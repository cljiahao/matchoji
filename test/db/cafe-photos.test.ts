import type { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createMigratedDb, readSupabaseFile } from '../support/supabase-db';

const ADMIN = '11111111-1111-4111-8111-111111111111';
const ALICE = '22222222-2222-4222-8222-222222222222';
const FILE = '99999999-9999-4999-8999-999999999999';

let db: PGlite;
let approved: string;
let pending: string;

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

const call = (who: string | null, sql: string, params: unknown[] = []) =>
  as(who, () => db.query<{ cafe_id: string; credit: string }>(sql, params));

const pathFor = (cafeId: string) => `cafes/${cafeId}/${FILE}.jpg`;

const add = (who: string | null, cafeId: string, path = pathFor(cafeId), credit = 'foodcnl') =>
  call(who, 'insert into public.cafe_photos (cafe_id, path, credit) values ($1, $2, $3)', [
    cafeId,
    path,
    credit,
  ]);

const seenBy = async (who: string | null) =>
  (await call(who, 'select cafe_id from public.cafe_photos')).rows.map((r) => r.cafe_id);

const cafe = async (name: string, status: string) =>
  (
    await db.query<{ id: string }>(
      `insert into public.cafes (name, city_slug, status) values ($1, 'singapore', $2) returning id`,
      [name, status]
    )
  ).rows[0].id;

beforeAll(async () => {
  db = await createMigratedDb();
  for (const id of [ADMIN, ALICE])
    await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, '{}')`, [
      id,
      `${id.slice(0, 4)}@example.com`,
    ]);
  await db.query('update public.profiles set is_admin = true where id = $1', [ADMIN]);
  approved = await cafe('Listed', 'approved');
  pending = await cafe('Waiting', 'pending');
  await add(ADMIN, approved);
  await add(ADMIN, pending);
});

afterAll(async () => {
  await db.close();
});

describe('cafe_photos', () => {
  it('shows a photo only where its café is visible', async () => {
    expect(await seenBy(null)).toEqual([approved]);
    expect(await seenBy(ALICE)).toEqual([approved]);
    expect((await seenBy(ADMIN)).sort()).toEqual([approved, pending].sort());
  });

  it('refuses writes from anyone but an admin', async () => {
    const other = await cafe('Other', 'approved');
    await expect(add(null, other)).rejects.toThrow(/permission denied/);
    await expect(add(ALICE, other)).rejects.toThrow(/row-level security/);
    await call(ALICE, `update public.cafe_photos set credit = 'mine'`);
    await call(ALICE, 'delete from public.cafe_photos');
    const left = await db.query<{ credit: string }>('select credit from public.cafe_photos');
    expect(left.rows.map((r) => r.credit)).toEqual(['foodcnl', 'foodcnl']);
    await expect(call(null, 'delete from public.cafe_photos')).rejects.toThrow(/permission denied/);
  });

  it('lets an admin add, change and remove one, and logs each change', async () => {
    const id = await cafe('Edited', 'approved');
    await add(ADMIN, id);
    await call(ADMIN, `update public.cafe_photos set credit = 'Ann' where cafe_id = $1`, [id]);
    await call(ADMIN, 'delete from public.cafe_photos where cafe_id = $1', [id]);
    const log = await db.query<{ action: string }>(
      `select action from public.audit_log
       where table_name = 'cafe_photos' and coalesce(new_row, old_row) ->> 'cafe_id' = $1
       order by id`,
      [id]
    );
    expect(log.rows.map((r) => r.action)).toEqual(['INSERT', 'UPDATE', 'DELETE']);
  });

  it('stamps updated_at itself', async () => {
    await call(
      ADMIN,
      `update public.cafe_photos set updated_at = '2000-01-01' where cafe_id = $1`,
      [approved]
    );
    const { rows } = await db.query<{ fresh: boolean }>(
      `select updated_at > now() - interval '1 minute' as fresh
       from public.cafe_photos where cafe_id = $1`,
      [approved]
    );
    expect(rows[0].fresh).toBe(true);
  });

  it("refuses a file outside the café's own folder and a blank or long credit", async () => {
    const id = await cafe('Checked', 'approved');
    for (const path of [
      pathFor(approved),
      `drinks/${id}/${FILE}.jpg`,
      `cafes/${id}/photo.jpg`,
      `cafes/${id}/${FILE}.jpg/../x.jpg`,
    ])
      await expect(add(ADMIN, id, path)).rejects.toThrow(/cafe_photos_check/);
    for (const credit of ['', '  \n ', 'a'.repeat(201)])
      await expect(add(ADMIN, id, pathFor(id), credit)).rejects.toThrow(/credit_check/);
  });

  it('goes with its café', async () => {
    const id = await cafe('Gone', 'approved');
    await add(ADMIN, id);
    await db.query('delete from public.cafes where id = $1', [id]);
    expect(await seenBy(ADMIN)).not.toContain(id);
  });

  it('runs twice', async () => {
    const sql = readSupabaseFile('migrations/20270101000000_cafe_photos.sql');
    await db.exec(sql);
    await db.exec(sql);
    expect(await seenBy(null)).toContain(approved);
  });
});
