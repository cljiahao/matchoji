// @vitest-environment jsdom
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { createFakeBrowserClient, makeSession } from '../../../../test/support/fake-browser-client';
import { renderWithQuery } from '../../../../test/support/render';

const supabase = vi.hoisted(() => ({ current: null as unknown }));
vi.mock('@/integrations/supabase/client', () => ({ createClient: () => supabase.current }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
  usePathname: () => '/',
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { SignInPromptProvider } from '@/features/auth';

import { LogHere, LogHereButton } from './log-here';

const CAFE = { id: 'c1', slug: 'kissa', name: 'Kissa', status: 'approved' as const };

function setup(session: ReturnType<typeof makeSession> | null) {
  const fake = createFakeBrowserClient({
    session,
    results: {
      drinks: { data: [], error: null },
      public_profiles: { data: { is_trusted_taster: false }, error: null },
    },
  });
  supabase.current = fake.client;
  renderWithQuery(
    <SignInPromptProvider>
      <LogHere cafe={CAFE}>
        <LogHereButton />
      </LogHere>
    </SignInPromptProvider>
  );
  return fake;
}

beforeAll(async () => {
  await import('./drink-log-flow');
}, 60_000);

describe('LogHere', () => {
  it('opens on this café’s drinks and returns focus on close', async () => {
    setup(makeSession());
    const button = screen.getByRole('button', { name: 'Log a drink here' });
    await waitFor(() => expect(button).toBeEnabled());

    await userEvent.click(button);
    expect(await screen.findByText('What did you have at Kissa?')).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');

    await waitFor(() => expect(button).toHaveFocus());
  });

  it('brings a signed-out visitor back to this café', async () => {
    window.history.replaceState(null, '', '/cafes/kissa');
    const { auth } = setup(null);
    const button = screen.getByRole('button', { name: 'Log a drink here' });
    await waitFor(() => expect(button).toBeEnabled());

    await userEvent.click(button);
    await userEvent.click(await screen.findByRole('button', { name: 'Continue with Google' }));

    const callback = new URL(auth.signInWithOAuth.mock.calls[0]![0].options.redirectTo);
    expect(callback.searchParams.get('next')).toBe('/cafes/kissa?log=drink&logCafe=kissa');
    window.history.replaceState(null, '', '/');
  });
});
