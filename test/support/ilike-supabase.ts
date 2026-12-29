import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/integrations/supabase/database.types';

type Row = Record<string, unknown>;

// PostgREST's ilike: * reads as %, and a backslash makes the next wildcard literal.
export function ilikeMatches(value: string, pattern: string): boolean {
  let source = '';
  for (let i = 0; i < pattern.length; i++) {
    let char = pattern[i];
    if (char === '%' || char === '*') source += '.*';
    else if (char === '_') source += '.';
    else {
      if (char === '\\') char = pattern[++i] ?? '';
      source += char.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }
  }
  return new RegExp(`^${source}$`, 'isu').test(value);
}

// Unlike createFakeSupabase, this one really filters, orders and limits, so a search test can
// say which rows come back rather than which calls were made.
export function createIlikeSupabase(tables: Record<string, Row[]>) {
  function builder(table: string) {
    let rows = [...(tables[table] ?? [])];
    let max = Infinity;
    const orders: string[] = [];
    const keep = (test: (row: Row) => boolean) => {
      rows = rows.filter(test);
      return api;
    };
    const api = {
      select: () => api,
      ilike: (column: string, pattern: string) =>
        keep((r) => ilikeMatches(String(r[column]), pattern)),
      or: (filter: string) => {
        const terms = filter.split(',').map((part) => {
          const [column, , ...pattern] = part.split('.');
          return { column, pattern: pattern.join('.') };
        });
        return keep((r) => terms.some((t) => ilikeMatches(String(r[t.column]), t.pattern)));
      },
      eq: (column: string, value: unknown) => keep((r) => !(column in r) || r[column] === value),
      neq: (column: string, value: unknown) => keep((r) => r[column] !== value),
      is: (column: string, value: unknown) => keep((r) => (r[column] ?? null) === value),
      in: (column: string, values: unknown[]) =>
        keep((r) => !(column in r) || values.includes(r[column])),
      order: (column: string) => {
        orders.push(column);
        return api;
      },
      limit: (n: number) => {
        max = n;
        return api;
      },
      range: (_from: number, to: number) => {
        max = to + 1;
        return api;
      },
      then: (resolve: (result: unknown) => unknown) => {
        const sorted = [...rows].sort((a, b) => {
          for (const column of orders) {
            const x = String(a[column] ?? '');
            const y = String(b[column] ?? '');
            if (x !== y) return x < y ? -1 : 1;
          }
          return 0;
        });
        return Promise.resolve({
          data: sorted.slice(0, max),
          error: null,
          count: rows.length,
        }).then(resolve);
      },
    };
    return api;
  }

  return { from: builder } as unknown as SupabaseClient<Database>;
}
