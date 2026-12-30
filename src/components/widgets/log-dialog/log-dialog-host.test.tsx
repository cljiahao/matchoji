// @vitest-environment jsdom
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { createFakeBrowserClient, makeSession } from '../../../../test/support/fake-browser-client';
import { renderWithQuery } from '../../../../test/support/render';

const supabase = vi.hoisted(() => ({ current: null as unknown }));
const router = vi.hoisted(() => ({ refresh: vi.fn(), push: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ createClient: () => supabase.current }));
vi.mock('next/navigation', () => ({ useRouter: () => router, usePathname: () => '/' }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock('@/features/label-scan/lib/downscale-image', () => ({
  downscaleImage: async (file: File) => file,
}));

import { SiteShell } from '@/components/layout';
import { SignInPromptProvider } from '@/features/auth';

import { LogDialog } from './log-dialog';
import { LogDialogHost, useOpenLog } from './log-dialog-host';

const DRINK = {
  id: 'd1',
  cafeId: 'c1',
  slug: 'latte',
  name: 'Hojicha latte',
  base: 'hojicha' as const,
  status: 'approved' as const,
  cafe: { slug: 'kissa', name: 'Kissa', area: null, citySlug: 'singapore' },
};

// The shape of an empty state: the button is gone once the page refreshes with the new rating.
function EmptyState({ stays }: { stays: boolean }) {
  const [empty, setEmpty] = useState(true);
  router.refresh.mockImplementation(() => {
    if (!stays) setEmpty(false);
  });
  return empty ? (
    <LogDialog initial={{ kind: 'drink', drink: DRINK }} trigger={<button>Log first</button>} />
  ) : (
    <p>Your first tasting</p>
  );
}

function setup(stays: boolean) {
  supabase.current = createFakeBrowserClient({
    session: makeSession(),
    results: {
      public_profiles: { data: { is_trusted_taster: false }, error: null },
      profiles: { data: null, error: null },
      notifications: { data: [], error: null, count: 0 },
      reviews: { data: null, error: null },
    },
  }).client;
  renderWithQuery(
    <SignInPromptProvider>
      <SiteShell>
        <EmptyState stays={stays} />
      </SiteShell>
    </SignInPromptProvider>
  );
}

async function openAndSave() {
  const trigger = screen.getByRole('button', { name: 'Log first' });
  await waitFor(() => expect(trigger).toBeEnabled());
  await userEvent.click(trigger);
  await userEvent.click(await screen.findByRole('radio', { name: '5 stars' }));
  await userEvent.click(screen.getByRole('button', { name: 'Save rating' }));
}

beforeAll(async () => {
  await import('@/features/cafes/components/drink-log-flow');
}, 60_000);

describe('one log dialog in the shell', () => {
  it('keeps the confirmation when the page refresh removes the trigger', async () => {
    setup(false);

    await openAndSave();

    expect(await screen.findByText('Your first tasting')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Rating saved' })).toBeInTheDocument();
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.getByRole('main')).toHaveFocus());
  });

  it('returns focus to the trigger when it is still there', async () => {
    setup(true);

    await openAndSave();
    await screen.findByRole('heading', { name: 'Rating saved' });
    await userEvent.keyboard('{Escape}');

    await waitFor(() => expect(screen.getByRole('button', { name: 'Log first' })).toHaveFocus());
  });
});

function OpenHost() {
  const openLog = useOpenLog();
  return <button onClick={(event) => openLog?.(undefined, event.currentTarget)}>Open</button>;
}

describe('while the session is loading', () => {
  it('offers no add or home-tea action until it knows who is asking', async () => {
    const fake = createFakeBrowserClient({
      results: {
        cafes: {
          data: [{ id: 'c1', slug: 'kissa', name: 'Kissa', status: 'approved' }],
          error: null,
        },
        drinks: { data: [], error: null },
      },
    });
    let resolve: () => void = () => {};
    const session = new Promise<{ data: { session: null } }>((done) => {
      resolve = () => done({ data: { session: null } });
    });
    fake.auth.getSession.mockImplementation(() => session);
    supabase.current = fake.client;
    renderWithQuery(
      <SignInPromptProvider>
        <LogDialogHost>
          <OpenHost />
        </LogDialogHost>
      </SignInPromptProvider>
    );
    const absent = (name: string) =>
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    await userEvent.click(await screen.findByRole('combobox', { name: 'Search cafés' }));
    await userEvent.paste('Kissa');
    const cafe = (await screen.findAllByRole('option', { name: /Kissa/ }))[0]!;
    absent('Add this café');
    absent('I brewed a tea at home');

    await userEvent.click(cafe);
    await screen.findByRole('combobox', { name: 'Search drinks' });
    await waitFor(() => expect(screen.queryByText('Searching…')).not.toBeInTheDocument());
    absent('Add a drink');

    await act(async () => resolve());
    expect(await screen.findByRole('button', { name: 'Add a drink' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(await screen.findByRole('button', { name: 'Add this café' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'I brewed a tea at home' })).toBeInTheDocument();
  });
});
