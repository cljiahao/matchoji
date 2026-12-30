// @vitest-environment jsdom
import { fireEvent, screen, waitFor } from '@testing-library/react';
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

const tree = (withButton: boolean) => (
  <SignInPromptProvider>
    <main tabIndex={-1}>
      <LogHere cafe={CAFE}>{withButton && <LogHereButton />}</LogHere>
    </main>
  </SignInPromptProvider>
);

function setup(session: ReturnType<typeof makeSession> | null) {
  const fake = createFakeBrowserClient({
    session,
    results: {
      drinks: { data: [], error: null },
      public_profiles: { data: { is_trusted_taster: false }, error: null },
    },
  });
  supabase.current = fake.client;
  const view = renderWithQuery(tree(true));
  return { ...fake, ...view };
}

beforeAll(async () => {
  await import('./drink-log-flow');
}, 60_000);

describe('LogHere', () => {
  it('opens on this café’s drinks and returns focus on close', async () => {
    setup(makeSession());
    const button = screen.getByRole('button', { name: 'Rate a drink here' });
    await userEvent.click(button);
    expect(await screen.findByText('What did you have at Kissa?')).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');

    await waitFor(() => expect(button).toHaveFocus());
  });

  it('lets a signed-out visitor pick a drink before signing in', async () => {
    setup(null);

    await userEvent.click(screen.getByRole('button', { name: 'Rate a drink here' }));

    expect(await screen.findByText('What did you have at Kissa?')).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Join Matchoji' })).not.toBeInTheDocument();
  });

  // Safari does not focus a button on click, so the focused element says nothing about it.
  it('returns focus to the clicked button even when clicking did not focus it', async () => {
    setup(makeSession());
    const button = screen.getByRole('button', { name: 'Rate a drink here' });
    fireEvent.click(button);
    await screen.findByText('What did you have at Kissa?');
    await userEvent.keyboard('{Escape}');

    await waitFor(() => expect(button).toHaveFocus());
  });

  it('falls back to the page when the button is gone', async () => {
    const { rerender } = setup(makeSession());
    const button = screen.getByRole('button', { name: 'Rate a drink here' });
    await userEvent.click(button);
    await screen.findByText('What did you have at Kissa?');
    rerender(tree(false));
    await userEvent.keyboard('{Escape}');

    await waitFor(() => expect(screen.getByRole('main')).toHaveFocus());
  });
});
