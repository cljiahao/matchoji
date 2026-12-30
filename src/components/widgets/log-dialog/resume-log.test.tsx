// @vitest-environment jsdom
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { createFakeBrowserClient, makeSession } from '../../../../test/support/fake-browser-client';
import { renderWithQuery } from '../../../../test/support/render';

const supabase = vi.hoisted(() => ({ current: null as unknown }));
vi.mock('@/integrations/supabase/client', () => ({ createClient: () => supabase.current }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
  usePathname: () => '/',
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock('@/features/label-scan/lib/downscale-image', () => ({
  downscaleImage: async (file: File) => file,
}));

import { SiteShell } from '@/components/layout';
import { SignInPromptProvider } from '@/features/auth';

const CAFE_ROW = {
  id: 'c1',
  slug: 'kissa',
  name: 'Kissa',
  city_slug: 'singapore',
  area: null,
  address: null,
  lat: null,
  lng: null,
  instagram_handle: null,
  website_url: null,
  status: 'approved',
};
const DRINK_ROW = {
  id: 'd1',
  cafe_id: 'c1',
  slug: 'latte',
  name: 'Hojicha latte',
  base: 'hojicha',
  style: 'latte',
  serving: 'hot',
  price: null,
  currency: 'SGD',
  photo_url: null,
  photo_credit: null,
  tea_product_id: null,
  status: 'approved',
};

// The whole shell, since it holds several log dialogs and only one may answer.
function arrive(url: string, session: ReturnType<typeof makeSession> | null = makeSession()) {
  window.history.replaceState(null, '', url);
  supabase.current = createFakeBrowserClient({
    session,
    results: {
      cafes: { data: CAFE_ROW, error: null },
      drinks: { data: DRINK_ROW, error: null },
      public_profiles: { data: { is_trusted_taster: false }, error: null },
      notifications: { data: [], error: null, count: 0 },
      profiles: { data: null, error: null },
    },
  }).client;
  renderWithQuery(
    <SignInPromptProvider>
      <SiteShell>page</SiteShell>
    </SignInPromptProvider>
  );
}

beforeAll(async () => {
  await Promise.all([
    import('@/features/cafes/components/drink-log-flow'),
    import('@/features/reviews/components/log-tasting-flow'),
  ]);
}, 60_000);

afterEach(() => window.history.replaceState(null, '', '/'));

describe('resuming a log after sign-in', () => {
  it('reopens exactly one dialog on the same drink and cleans the URL', async () => {
    arrive('/cafes/kissa/latte?ref=ig&log=drink&logCafe=kissa&logDrink=latte');

    expect(await screen.findByRole('heading', { name: 'Rate Hojicha latte' })).toBeInTheDocument();
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(window.location.search).toBe('?ref=ig');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('reopens on the same café', async () => {
    arrive('/cafes/kissa?log=drink&logCafe=kissa');

    expect(await screen.findByText('What did you have at Kissa?')).toBeInTheDocument();
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
  });

  it('reopens on the add-café form with the typed name', async () => {
    arrive('/cafes?log=add-cafe&logName=Kissa+Two');

    expect(await screen.findByLabelText('Café name')).toHaveValue('Kissa Two');
    expect(window.location.search).toBe('');
  });

  it('opens nothing for a visitor who did not finish signing in', async () => {
    arrive('/cafes/kissa?log=drink&logCafe=kissa', null);

    await waitFor(() => expect(window.location.search).toBe(''));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
