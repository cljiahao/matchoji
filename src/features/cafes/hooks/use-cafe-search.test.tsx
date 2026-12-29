// @vitest-environment jsdom
import { waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createFakeBrowserClient } from '../../../../test/support/fake-browser-client';
import { renderHookWithQuery } from '../../../../test/support/render';

const supabase = vi.hoisted(() => ({ current: null as unknown }));
vi.mock('@/integrations/supabase/client', () => ({ createClient: () => supabase.current }));

import { useCafeSearch } from './use-cafe-search.query';

afterEach(() => window.history.replaceState(null, '', '/'));

describe('useCafeSearch', () => {
  it('searches the chosen city first', async () => {
    window.history.replaceState(null, '', '/cafes?city=johor-bahru');
    const fake = createFakeBrowserClient({ results: { cafes: { data: [], error: null } } });
    supabase.current = fake.client;

    renderHookWithQuery(() => useCafeSearch('kissa'));

    await waitFor(() =>
      expect(fake.calls).toContainEqual({
        table: 'cafes',
        method: 'eq',
        args: ['city_slug', 'johor-bahru'],
      })
    );
  });
});
