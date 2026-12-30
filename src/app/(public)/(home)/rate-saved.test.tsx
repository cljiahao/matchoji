// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { createFakeBrowserClient, makeSession } from '../../../../test/support/fake-browser-client';
import { renderWithQuery } from '../../../../test/support/render';

const state = vi.hoisted(() => ({
  browser: null as unknown,
  saved: [] as unknown[],
  refresh: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({ createClient: () => state.browser }));
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => ({ refresh: state.refresh, push: vi.fn() }),
}));
vi.mock('next/server', () => ({ connection: vi.fn(async () => undefined) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock('@/integrations/supabase/server', () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: 'u1' } } }) } }),
}));
vi.mock('@/features/social', () => ({ TastingFeed: () => null, loadFeed: async () => [] }));
vi.mock('@/features/journal', () => ({ listSavedDrinks: async () => state.saved }));
vi.mock('@/features/products', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/products')>()),
  listProducts: async () => ({ products: [], total: 1 }),
}));
vi.mock('@/features/cafes', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/cafes')>()),
  listLatestTasterDrinkReviews: async () => [],
  listHomeLattes: async () => [],
  countDrinks: async () => 1,
}));

import { SignInPromptProvider } from '@/features/auth';

import Home from './page';

const drink = (id: string) => ({
  id,
  cafeId: 'c1',
  slug: id,
  name: `Drink ${id}`,
  base: 'hojicha',
  style: 'latte',
  serving: 'hot',
  price: null,
  currency: 'SGD',
  photoUrl: null,
  photoCredit: null,
  teaProductId: null,
  status: 'approved',
  scores: {
    tasterAvg: null,
    tasterCount: 0,
    tasterDisclosedCount: 0,
    communityAvg: null,
    communityCount: 0,
  },
  cafe: { slug: 'kissa', name: 'Kissa', area: null, citySlug: 'singapore' },
  cafeLocation: { address: null, lat: null, lng: null },
});

const page = async () => (
  <SignInPromptProvider>
    <main tabIndex={-1}>{await Home({ searchParams: Promise.resolve({}) })}</main>
  </SignInPromptProvider>
);

async function setup(session: ReturnType<typeof makeSession> | null) {
  state.browser = createFakeBrowserClient({
    session,
    results: {
      public_profiles: { data: { is_trusted_taster: false }, error: null },
      reviews: { data: { id: 'r1' }, error: null },
    },
  }).client;
  const view = renderWithQuery(await page());
  const button = screen.getByRole('button', { name: 'Rate it: Drink a at Kissa' });
  await waitFor(() => expect(button).toBeEnabled());
  await userEvent.click(button);
  return view;
}

beforeAll(async () => {
  await import('@/features/cafes/components/drink-log-flow');
}, 60_000);

beforeEach(() => {
  state.refresh.mockReset();
});

describe('rating a saved drink from home', () => {
  it.each([
    ['others are left', ['b']],
    ['it was the last', []],
  ])('keeps the confirmation when the drink leaves the list and %s', async (_case, left) => {
    state.saved = ['a', ...left].map(drink);
    const view = await setup(makeSession());
    await userEvent.click(await screen.findByRole('radio', { name: '5 stars' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save rating' }));
    expect(await screen.findByRole('link', { name: 'See the drink' })).toBeInTheDocument();
    expect(state.refresh).toHaveBeenCalled();

    // What the refresh brings back: the database has taken the rated drink off the list.
    state.saved = left.map(drink);
    view.rerender(await page());

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('link', { name: 'See the drink' })).toBeInTheDocument();
    expect(screen.queryByText('Drink a', { selector: 'h3' })).not.toBeInTheDocument();
    expect(screen.queryAllByText('You want to try')).toHaveLength(left.length);

    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.getByRole('main', { hidden: true })).toHaveFocus());
  });

  it('asks for sign-in when the session has lapsed', async () => {
    state.saved = [drink('a')];
    await setup(null);
    expect(await screen.findByRole('dialog', { name: 'Join Matchoji' })).toBeInTheDocument();
  });
});
