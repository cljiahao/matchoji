// @vitest-environment jsdom
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createFakeBrowserClient, makeSession } from '../../../../test/support/fake-browser-client';
import { renderWithQuery } from '../../../../test/support/render';

const supabase = vi.hoisted(() => ({ current: null as unknown }));
vi.mock('@/integrations/supabase/client', () => ({ createClient: () => supabase.current }));
vi.mock('next/navigation', () => ({ usePathname: () => '/drinks' }));

const toast = vi.hoisted(() => ({ error: vi.fn() }));
vi.mock('sonner', () => ({ toast }));

import { SignInPromptProvider } from '@/features/auth';

import { SaveDrinkButton } from './save-drink-button';

function setup(options: Parameters<typeof createFakeBrowserClient>[0], compact = false) {
  const fake = createFakeBrowserClient(options);
  supabase.current = fake.client;
  renderWithQuery(<SaveDrinkButton drinkId="d1" compact={compact} />);
  return fake;
}

const saved = (ids: string[]) => ({ data: ids.map((drink_id) => ({ drink_id })), error: null });
const ok = { data: null, error: null };
const button = () => screen.findByRole('button', { name: 'Want to try' });

beforeEach(() => {
  vi.clearAllMocks();
});

describe('SaveDrinkButton', () => {
  it('gives the compact button a 44px hit area without drawing it bigger', async () => {
    setup({ session: null, results: {} }, true);
    const toggle = await button();
    // 32px less its 1px border is 30px inside, so the overlay reaches 7px out on each side.
    expect(toggle).toHaveClass('h-8', 'w-8', 'after:-inset-[7px]');
  });

  it('keeps the labelled button 44px high at every width', async () => {
    setup({ session: null, results: {} });
    const toggle = await button();
    expect(toggle).toHaveClass('min-h-11');
    expect(toggle).not.toHaveClass('md:min-h-0');
  });

  it('saves then removes, from one saved-list read', async () => {
    const { calls } = setup({
      session: makeSession(),
      results: { drink_wishlist: [saved([]), ok, ok] },
    });
    const toggle = await button();
    await waitFor(() => expect(toggle).toBeEnabled());
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(toggle);

    await waitFor(() => expect(toggle).toHaveAttribute('aria-pressed', 'true'));
    expect(calls.some((c) => c.method === 'upsert')).toBe(true);

    await userEvent.click(toggle);
    await waitFor(() => expect(toggle).toHaveAttribute('aria-pressed', 'false'));
    expect(calls.some((c) => c.method === 'delete')).toBe(true);
    expect(calls.filter((c) => c.method === 'select')).toHaveLength(1);
  });

  it('shows an already-saved drink as pressed', async () => {
    setup({ session: makeSession(), results: { drink_wishlist: saved(['d1']) } });
    const toggle = await button();
    await waitFor(() => expect(toggle).toHaveAttribute('aria-pressed', 'true'));
  });

  it('rolls back and explains when saving fails', async () => {
    setup({
      session: makeSession(),
      results: { drink_wishlist: [saved([]), { data: null, error: new Error('rls') }] },
    });
    const toggle = await button();
    await waitFor(() => expect(toggle).toBeEnabled());
    await userEvent.click(toggle);
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('Could not update your list. Try again.')
    );
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
  });

  it('asks a signed-out visitor to sign in, and writes nothing', async () => {
    const fake = createFakeBrowserClient({});
    supabase.current = fake.client;
    renderWithQuery(
      <SignInPromptProvider>
        <SaveDrinkButton drinkId="d1" />
      </SignInPromptProvider>
    );
    const toggle = await button();
    await waitFor(() => expect(toggle).toBeEnabled());
    await userEvent.click(toggle);

    expect(await screen.findByText('Sign in to save drinks you want to try.')).toBeInTheDocument();
    expect(fake.auth.signInWithOAuth).not.toHaveBeenCalled();
    expect(fake.calls.some((c) => c.table === 'drink_wishlist')).toBe(false);
  });

  it('has an icon-only compact form with the same name', async () => {
    setup({ session: makeSession(), results: { drink_wishlist: saved([]) } }, true);
    expect(await button()).not.toHaveTextContent('Want to try');
  });
});
