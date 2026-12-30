import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createMigratedDb } from '../support/supabase-db';

let db: PGlite;

beforeAll(async () => {
  db = await createMigratedDb();
}, 30_000);

afterAll(async () => {
  await db.close();
});

describe('Postgres version', () => {
  // The hosted database runs the major in supabase/config.toml; a newer test engine could
  // pass SQL that production rejects.
  it('matches major_version in supabase/config.toml', async () => {
    const config = readFileSync(join(process.cwd(), 'supabase/config.toml'), 'utf8');
    const declared = /^major_version\s*=\s*(\d+)/m.exec(config)?.[1];
    expect(declared).toBeDefined();

    const { rows } = await db.query<{ major: number }>(
      "select current_setting('server_version_num')::int / 10000 as major"
    );
    expect(rows[0]?.major).toBe(Number(declared));
  });
});
