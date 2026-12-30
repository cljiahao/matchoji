// @vitest-environment jsdom
import { screen, within } from '@testing-library/react';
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

import { RateThisDrink } from './rate-this-drink';

const DRINK = {
  id: 'd1',
  cafeId: 'c1',
  slug: 'hojicha-latte',
  name: 'Hojicha latte',
  base: 'hojicha' as const,
  status: 'approved' as const,
  cafe: { slug: 'kissa', name: 'Kissa', area: null, citySlug: 'singapore' },
};

function setup(session: ReturnType<typeof makeSession> | null) {
  const fake = createFakeBrowserClient({
    session,
    results: { public_profiles: { data: { is_trusted_taster: false }, error: null } },
  });
  supabase.current = fake.client;
  const view = renderWithQuery(
    <SignInPromptProvider>
      <RateThisDrink drink={DRINK} />
    </SignInPromptProvider>
  );
  return { ...view, ...fake };
}

beforeAll(async () => {
  await import('./drink-log-flow');
}, 60_000);

describe('RateThisDrink', () => {
  it('is a pill that takes its own row on a phone', () => {
    setup(null);
    expect(screen.getByRole('button', { name: 'Rate it' })).toHaveClass(
      'rounded-full',
      'w-full',
      'sm:w-auto'
    );
  });

  it('opens the rating form for a signed-in visitor', async () => {
    setup(makeSession());

    await userEvent.click(screen.getByRole('button', { name: 'Rate it' }));

    expect(await screen.findByRole('heading', { name: 'Rate Hojicha latte' })).toBeInTheDocument();
  });

  it('asks a signed-out visitor to sign in first', async () => {
    setup(null);

    await userEvent.click(screen.getByRole('button', { name: 'Rate it' }));

    const prompt = await screen.findByRole('dialog', { name: 'Join Matchoji' });
    expect(within(prompt).getByText('Sign in to rate café drinks.')).toBeInTheDocument();
  });

  it('brings the visitor back to this drink after Google sign-in', async () => {
    window.history.replaceState(null, '', '/cafes/kissa/hojicha-latte?ref=ig');
    const { auth } = setup(null);

    await userEvent.click(screen.getByRole('button', { name: 'Rate it' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Continue with Google' }));

    const callback = new URL(auth.signInWithOAuth.mock.calls[0]![0].options.redirectTo);
    expect(callback.searchParams.get('next')).toBe(
      '/cafes/kissa/hojicha-latte?ref=ig&log=drink&logCafe=kissa&logDrink=hojicha-latte'
    );
    window.history.replaceState(null, '', '/');
  });
});
