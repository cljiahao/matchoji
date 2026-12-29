// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { createFakeBrowserClient, makeSession } from '../../../../test/support/fake-browser-client';
import type { createFakeSupabase } from '../../../../test/support/fake-supabase';

const supabase = vi.hoisted(() => ({ current: null as unknown }));
vi.mock('@/integrations/supabase/client', () => ({ createClient: () => supabase.current }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
  usePathname: () => '/',
}));

import { UserMenu } from './user-menu';

type Results = Parameters<typeof createFakeSupabase>[0];

async function openAs(admin: boolean, results: Results = {}) {
  const fake = createFakeBrowserClient({
    session: makeSession(),
    results: {
      'rpc:is_admin': { data: admin, error: null },
      admin_cafes: { data: null, error: null, count: 1 },
      admin_drinks: { data: null, error: null, count: 2 },
      ...results,
    },
  });
  supabase.current = fake.client;
  render(<UserMenu />);
  await userEvent.click(await screen.findByRole('button', { name: 'Account menu' }));
  return fake;
}

describe('UserMenu admin item', () => {
  it('links an admin to /admin with the number waiting', async () => {
    await openAs(true);
    const item = await screen.findByRole('menuitem', { name: /^Admin ?, 3 waiting$/ });
    expect(item).toHaveAttribute('href', '/admin');
    expect(item).toHaveClass('min-h-11');
  });

  it('shows a non-admin nothing', async () => {
    const fake = await openAs(false);
    await waitFor(() => expect(fake.calls.some((c) => c.table === 'rpc:is_admin')).toBe(true));
    expect(screen.queryByRole('menuitem', { name: /Admin/ })).not.toBeInTheDocument();
  });

  it('shows nothing, and never counts, when the admin check fails', async () => {
    const fake = await openAs(false, {
      'rpc:is_admin': { data: null, error: { message: 'down' } },
    });
    await waitFor(() => expect(fake.calls.some((c) => c.table === 'rpc:is_admin')).toBe(true));
    expect(screen.queryByRole('menuitem', { name: /Admin/ })).not.toBeInTheDocument();
    expect(fake.calls.map((c) => c.table)).toEqual(['rpc:is_admin']);
  });

  it('leaves the number off for an admin when a count fails', async () => {
    await openAs(true, {
      admin_cafes: { data: null, error: { message: 'down' }, count: null },
    });
    expect(await screen.findByRole('menuitem', { name: 'Admin' })).toBeInTheDocument();
  });
});
