// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createFakeBrowserClient, makeSession } from '../support/fake-browser-client';
import { makeEntry } from '../support/journal';
import { createTestQueryClient, makeReview, renderWithQuery } from '../support/render';

const state = vi.hoisted(() => ({
  user: null as { id: string } | null,
  browser: null as unknown,
  listSavedDrinks: vi.fn(),
  listMyReviews: vi.fn(),
  listWishlist: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock('sonner', () => ({ toast: { error: state.toastError, success: vi.fn() } }));

vi.mock('next/server', () => ({ connection: async () => {} }));
vi.mock('next/navigation', () => ({
  usePathname: () => '/journal',
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));
vi.mock('@/integrations/supabase/server', () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: state.user } }) } }),
}));
vi.mock('@/integrations/supabase/client', () => ({ createClient: () => state.browser }));
vi.mock('@/features/journal', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/journal')>()),
  listSavedDrinks: (...a: unknown[]) => state.listSavedDrinks(...a),
  listMyReviews: (...a: unknown[]) => state.listMyReviews(...a),
  listWishlist: (...a: unknown[]) => state.listWishlist(...a),
}));

import JournalPage, { metadata } from '@/app/(public)/journal/(list)/page';
import type { DrinkListing } from '@/features/cafes';
import type { DrinkJournalEntry } from '@/features/journal';
import { SaveDrinkButton } from '@/features/journal';

const savedDrink = (id: string, name: string, cafe: string, citySlug: string): DrinkListing => ({
  id,
  cafeId: `c-${id}`,
  slug: id,
  name,
  base: 'hojicha',
  style: 'latte',
  serving: 'iced',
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
  cafe: { slug: `cafe-${id}`, name: cafe, area: null, citySlug },
});

const drinkRating: DrinkJournalEntry = {
  ...makeReview({ id: 'r-drink', productId: null, drinkId: 'd1', tastedOn: '2026-09-05' }),
  drink: {
    id: 'd1',
    slug: 'hojicha-latte',
    name: 'Hojicha Latte',
    base: 'hojicha',
    cafe: { id: 'c1', slug: 'kurasu', name: 'Kurasu' },
  },
};

const teaTasting = (n: number) =>
  makeEntry({
    id: `r-tea-${n}`,
    tastedOn: `2026-0${n}-01`,
    product: { id: `p${n}`, name: `Sencha ${n}` },
  });

const savedTea = {
  id: 'p9',
  name: 'Uji Gold',
  brand: null,
  category: 'matcha',
  status: 'approved',
  stash: { ownedQuantity: 0, openedOn: null },
};

// The result answers the list's own writes; the list never reads the saved ids.
function stubBrowser(writeError: unknown = null) {
  const fake = createFakeBrowserClient({
    session: makeSession({ id: 'u1' }),
    results: {
      drink_wishlist: { data: null, error: writeError },
      wishlist: { data: [{ product_id: 'p9' }], error: null },
    },
  });
  state.browser = fake.client;
  return fake;
}

const open = async (tab?: string | string[]) =>
  renderWithQuery(await JournalPage({ searchParams: Promise.resolve({ tab }) }));

const currentTab = () =>
  within(screen.getByRole('navigation', { name: 'My drinks' })).getByRole('link', {
    current: 'page',
  });

beforeEach(() => {
  window.history.pushState({}, '', '/journal');
  state.user = { id: 'u1' };
  state.listSavedDrinks.mockReset().mockResolvedValue([]);
  state.listMyReviews.mockReset().mockResolvedValue([]);
  state.listWishlist.mockReset().mockResolvedValue([]);
  stubBrowser();
  state.toastError.mockReset();
  vi.spyOn(Date, 'now').mockReturnValue(1000);
});

describe('My drinks', () => {
  it('is titled My drinks', async () => {
    await open();
    expect(metadata.title).toBe('My drinks');
    expect(screen.getByRole('heading', { level: 1, name: 'My drinks' })).toBeInTheDocument();
  });

  it('links each tab to its own address', async () => {
    await open();
    expect(
      within(screen.getByRole('navigation', { name: 'My drinks' }))
        .getAllByRole('link')
        .map((link) => [link.textContent, link.getAttribute('href')])
    ).toEqual([
      ['Want to try', '/journal?tab=want-to-try'],
      ['Rated', '/journal?tab=rated'],
      ['Teas', '/journal?tab=teas'],
    ]);
  });

  it.each([undefined, 'nonsense', ['rated', 'teas']])(
    'opens on Want to try for a tab value of %s',
    async (tab) => {
      await open(tab);
      expect(currentTab()).toHaveTextContent('Want to try');
      expect(state.listSavedDrinks).toHaveBeenCalledWith(expect.anything(), 'u1');
    }
  );

  describe('signed out', () => {
    beforeEach(() => {
      state.user = null;
    });

    it('reads nothing', async () => {
      await open('rated');
      expect(screen.getByRole('heading', { name: 'My drinks' })).toBeInTheDocument();
      expect(screen.queryByRole('navigation', { name: 'My drinks' })).not.toBeInTheDocument();
      expect(state.listSavedDrinks).not.toHaveBeenCalled();
      expect(state.listMyReviews).not.toHaveBeenCalled();
      expect(state.listWishlist).not.toHaveBeenCalled();
    });

    it('signs in and comes back to the same tab', async () => {
      window.history.pushState({}, '', '/journal?tab=rated');
      const fake = createFakeBrowserClient();
      state.browser = fake.client;
      await open('rated');

      await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

      const redirectTo = fake.auth.signInWithOAuth.mock.calls[0][0].options.redirectTo;
      expect(new URL(redirectTo).searchParams.get('next')).toBe('/journal?tab=rated');
    });
  });

  describe('Want to try', () => {
    const both = [
      savedDrink('d2', 'Matcha Latte', 'Kurasu JB', 'johor-bahru'),
      savedDrink('d1', 'Hojicha Latte', 'Kurasu', 'singapore'),
    ];

    it('lists saved drinks from both cities, newest first, with café and city', async () => {
      state.listSavedDrinks.mockResolvedValue(both);
      await open();

      const rows = screen.getAllByRole('listitem').filter((li) => within(li).queryByRole('button'));
      expect(rows).toHaveLength(2);
      expect(rows[0]).toHaveTextContent('Matcha Latte');
      expect(rows[0]).toHaveTextContent('Kurasu JB · Johor Bahru');
      expect(rows[1]).toHaveTextContent('Hojicha Latte');
      expect(rows[1]).toHaveTextContent('Kurasu · Singapore');
      expect(state.listMyReviews).not.toHaveBeenCalled();
      expect(state.listWishlist).not.toHaveBeenCalled();
    });

    const IDS = ['drink-wishlist', 'u1'];
    const writes = (fake: ReturnType<typeof stubBrowser>) =>
      fake.calls.filter((c) => c.method === 'delete' || c.method === 'upsert').map((c) => c.method);
    const buttons = () => screen.getAllByRole('button', { name: 'Want to try' });
    const notes = () => screen.queryAllByText(/taken off your list/);

    const list = () => JournalPage({ searchParams: Promise.resolve({}) });

    async function show(page: React.ReactElement, client = createTestQueryClient()) {
      const view = render(<QueryClientProvider client={client}>{page}</QueryClientProvider>);
      await waitFor(() => buttons().forEach((button) => expect(button).toBeEnabled()));
      return view;
    }

    const openWith = async (client = createTestQueryClient()) => show(await list(), client);

    it('takes a drink off and puts it back without leaving the page', async () => {
      const fake = stubBrowser();
      state.listSavedDrinks.mockResolvedValue([both[1]]);
      await openWith();
      const [button] = buttons();
      expect(button).toHaveAttribute('aria-pressed', 'true');
      expect(notes()).toHaveLength(0);

      await userEvent.click(button);
      expect(button).toHaveAttribute('aria-pressed', 'false');
      expect(screen.getByText(/Hojicha Latte is taken off your list/)).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /Hojicha Latte/ })).toBeInTheDocument();

      await waitFor(() => expect(button).toBeEnabled());
      await userEvent.click(button);
      expect(button).toHaveAttribute('aria-pressed', 'true');
      expect(notes()).toHaveLength(0);
      expect(writes(fake)).toEqual(['delete', 'upsert']);
    });

    it('changes only the tapped drink when the saved ids failed to load', async () => {
      const fake = stubBrowser();
      state.listSavedDrinks.mockResolvedValue(both);
      const client = createTestQueryClient();
      await client.prefetchQuery({
        queryKey: IDS,
        queryFn: () => Promise.reject(new Error('offline')),
      });
      await openWith(client);

      await userEvent.click(buttons()[0]);

      expect(buttons()[0]).toHaveAttribute('aria-pressed', 'false');
      expect(buttons()[1]).toHaveAttribute('aria-pressed', 'true');
      expect(notes()).toHaveLength(1);
      expect(writes(fake)).toEqual(['delete']);
      expect(client.getQueryData(IDS)).toBeUndefined();
    });

    it('removes, not adds, a drink missing from an older list of saved ids', async () => {
      const fake = stubBrowser();
      state.listSavedDrinks.mockResolvedValue(both);
      const client = createTestQueryClient();
      client.setQueryData(IDS, ['d1']);
      await openWith(client);
      expect(buttons()[0]).toHaveAttribute('aria-pressed', 'true');
      expect(notes()).toHaveLength(0);

      await userEvent.click(buttons()[0]);

      expect(writes(fake)).toEqual(['delete']);
      expect(notes()).toHaveLength(1);
    });

    async function takeOffAndLeave() {
      stubBrowser();
      state.listSavedDrinks.mockResolvedValue([both[1]]);
      const client = createTestQueryClient();
      const page = await list();
      const view = await show(page, client);
      await userEvent.click(buttons()[0]);
      view.unmount();
      return { client, page };
    }

    it('still shows a drink as taken off when the same list is restored', async () => {
      const { client, page } = await takeOffAndLeave();
      await show(page, client);
      expect(buttons()[0]).toHaveAttribute('aria-pressed', 'false');
    });

    it('believes a newer list that has the drink again', async () => {
      const { client } = await takeOffAndLeave();
      vi.mocked(Date.now).mockReturnValue(2000);
      await openWith(client);
      expect(buttons()[0]).toHaveAttribute('aria-pressed', 'true');
      expect(notes()).toHaveLength(0);
    });

    it('treats a change from the save button on another page the same way', async () => {
      stubBrowser();
      state.listSavedDrinks.mockResolvedValue([both[1]]);
      const client = createTestQueryClient();
      const oldPage = await list();
      (await show(oldPage, client)).unmount();

      state.browser = createFakeBrowserClient({
        session: makeSession({ id: 'u1' }),
        results: {
          drink_wishlist: [
            { data: [{ drink_id: 'd1' }], error: null },
            { data: null, error: null },
          ],
        },
      }).client;
      const elsewhere = await show(<SaveDrinkButton drinkId="d1" />, client);
      await waitFor(() => expect(buttons()[0]).toHaveAttribute('aria-pressed', 'true'));
      await userEvent.click(buttons()[0]);
      elsewhere.unmount();

      stubBrowser();
      const restored = await show(oldPage, client);
      expect(buttons()[0]).toHaveAttribute('aria-pressed', 'false');
      restored.unmount();

      vi.mocked(Date.now).mockReturnValue(2000);
      await openWith(client);
      expect(buttons()[0]).toHaveAttribute('aria-pressed', 'true');
    });

    it('keeps the drink saved when the removal fails', async () => {
      const fake = stubBrowser(new Error('offline'));
      state.listSavedDrinks.mockResolvedValue([both[1]]);
      await openWith();

      await userEvent.click(buttons()[0]);

      await waitFor(() => expect(state.toastError).toHaveBeenCalledTimes(1));
      expect(writes(fake)).toEqual(['delete']);
      expect(buttons()[0]).toHaveAttribute('aria-pressed', 'true');
      expect(notes()).toHaveLength(0);
    });

    it('says how to save a drink and links to cafés when empty', async () => {
      await open();
      expect(screen.getByText(/Nothing saved yet/)).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Browse cafés' })).toHaveAttribute('href', '/cafes');
    });
  });

  describe('Rated', () => {
    it('lists drink ratings only, with edit and delete', async () => {
      state.listMyReviews.mockResolvedValue([drinkRating, teaTasting(1)]);
      await open('rated');

      expect(currentTab()).toHaveTextContent('Rated');
      expect(state.listMyReviews).toHaveBeenCalledWith(expect.anything(), 'u1');
      expect(screen.getByRole('link', { name: 'Hojicha Latte' })).toBeInTheDocument();
      expect(screen.queryByText('Sencha 1')).not.toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'Edit your tasting of Hojicha Latte' })
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'Delete your tasting of Hojicha Latte' })
      ).toBeInTheDocument();
      expect(state.listSavedDrinks).not.toHaveBeenCalled();
      expect(state.listWishlist).not.toHaveBeenCalled();
    });

    it('offers to rate a drink when there are only tea tastings', async () => {
      state.listMyReviews.mockResolvedValue([teaTasting(1)]);
      await open('rated');
      expect(screen.getByText('No drinks rated yet.')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Rate a drink' })).toBeInTheDocument();
    });
  });

  describe('Teas', () => {
    it('holds saved teas, tea tastings, stats, taste and year links', async () => {
      state.listMyReviews.mockResolvedValue([
        drinkRating,
        teaTasting(3),
        teaTasting(2),
        teaTasting(1),
      ]);
      state.listWishlist.mockResolvedValue([savedTea]);
      await open('teas');

      expect(currentTab()).toHaveTextContent('Teas');
      expect(state.listMyReviews).toHaveBeenCalledWith(expect.anything(), 'u1');
      expect(state.listWishlist).toHaveBeenCalledWith(expect.anything(), 'u1');
      expect(screen.getByText('3 tastings')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: '2026' })).toHaveAttribute(
        'href',
        '/journal/year/2026'
      );
      expect(screen.getByRole('heading', { name: 'Your taste' })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Sencha 1' })).toBeInTheDocument();
      expect(screen.queryByText('Hojicha Latte')).not.toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Saved teas' })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Uji Gold' })).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'Edit your tasting of Sencha 1' })
      ).toBeInTheDocument();
      expect(state.listSavedDrinks).not.toHaveBeenCalled();
    });

    it('invites a first tea tasting when there is none', async () => {
      state.listMyReviews.mockResolvedValue([drinkRating]);
      await open('teas');
      expect(screen.getByText(/No tea tastings yet/)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Rate a tea' })).toBeInTheDocument();
      expect(screen.getByText(/Nothing saved yet/)).toBeInTheDocument();
      expect(screen.queryByText('Teas rated')).not.toBeInTheDocument();
    });
  });
});
