// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createFakeBrowserClient, makeSession } from '../support/fake-browser-client';
import { makeEntry } from '../support/journal';
import { makeReview, renderWithQuery } from '../support/render';

const state = vi.hoisted(() => ({
  user: null as { id: string } | null,
  browser: null as unknown,
  listSavedDrinks: vi.fn(),
  listMyReviews: vi.fn(),
  listWishlist: vi.fn(),
}));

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

function useBrowser(savedIds: string[], removal?: { error: unknown }) {
  const fake = createFakeBrowserClient({
    session: makeSession({ id: 'u1' }),
    results: {
      drink_wishlist: [
        { data: savedIds.map((drink_id) => ({ drink_id })), error: null },
        { data: null, error: removal?.error ?? null },
      ],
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
  useBrowser([]);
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
      useBrowser(['d2', 'd1']);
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

    it('takes a drink off and puts it back without leaving the page', async () => {
      const fake = useBrowser(['d1']);
      state.listSavedDrinks.mockResolvedValue([both[1]]);
      await open();
      const button = screen.getByRole('button', { name: 'Want to try' });
      await waitFor(() => expect(button).toHaveAttribute('aria-pressed', 'true'));
      expect(screen.queryByText(/taken off your list/)).not.toBeInTheDocument();

      await userEvent.click(button);
      expect(button).toHaveAttribute('aria-pressed', 'false');
      expect(screen.getByText(/Hojicha Latte is taken off your list/)).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /Hojicha Latte/ })).toBeInTheDocument();

      await waitFor(() => expect(button).toBeEnabled());
      await userEvent.click(button);
      expect(button).toHaveAttribute('aria-pressed', 'true');
      expect(screen.queryByText(/taken off your list/)).not.toBeInTheDocument();
      expect(fake.calls.filter((c) => c.method === 'delete')).toHaveLength(1);
      expect(fake.calls.filter((c) => c.method === 'upsert')).toHaveLength(1);
    });

    it('keeps the drink saved when the removal fails', async () => {
      useBrowser(['d1'], { error: new Error('offline') });
      state.listSavedDrinks.mockResolvedValue([both[1]]);
      await open();
      const button = screen.getByRole('button', { name: 'Want to try' });
      await waitFor(() => expect(button).toHaveAttribute('aria-pressed', 'true'));

      await userEvent.click(button);

      await waitFor(() => expect(button).toHaveAttribute('aria-pressed', 'true'));
      expect(screen.queryByText(/taken off your list/)).not.toBeInTheDocument();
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
      expect(screen.getByRole('button', { name: 'Log a drink' })).toBeInTheDocument();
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
