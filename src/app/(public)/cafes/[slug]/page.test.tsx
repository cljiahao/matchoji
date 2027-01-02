// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { makeReview } from '../../../../../test/support/render';

const state = vi.hoisted(() => ({
  page: { kind: 'missing' } as unknown,
  mine: false,
  reviews: [] as unknown[],
  jsonLd: vi.fn(() => ({})),
}));

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
  permanentRedirect: (to: string) => {
    throw new Error(`REDIRECT:${to}`);
  },
}));
vi.mock('@/integrations/supabase/server', () => ({ createClient: async () => ({}) }));
vi.mock('@/components/widgets/tea-map', () => ({ TeaMap: () => <div>map</div> }));
vi.mock('@/features/share', () => ({
  cafeJsonLd: state.jsonLd,
  cafeMetadata: () => ({ title: 'Kurasu' }),
  serializeJsonLd: () => '{}',
}));
vi.mock('@/features/cafes', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/cafes')>()),
  getCafePage: async () => state.page,
  latestTasterReviews: async () => state.reviews,
  isMyCafe: async () => state.mine,
  // The dialog these belong to is covered by their own tests.
  LogHere: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  LogHereButton: () => <button>Rate a drink here</button>,
}));

import CafePage, { generateMetadata } from './page';

const cafe = {
  id: 'c1',
  slug: 'kurasu-bugis',
  name: 'Kurasu',
  citySlug: 'singapore',
  area: 'Bugis',
  address: '1 Bugis St',
  lat: 1.3,
  lng: 103.85,
  instagramHandle: 'kurasu',
  websiteUrl: 'https://kurasu.test',
  status: 'approved',
};
const scores = {
  tasterAvg: null,
  tasterCount: 0,
  tasterDisclosedCount: 0,
  communityAvg: null,
  communityCount: 0,
};

const params = (slug: string) => ({ params: Promise.resolve({ slug }) });

beforeEach(() => {
  state.page = { kind: 'missing' };
  state.mine = false;
  state.reviews = [];
  state.jsonLd.mockClear();
});

describe('café page', () => {
  it('notFound for unknown slug', async () => {
    await expect(CafePage(params('nope'))).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('notFound for a malformed slug without reading', async () => {
    await expect(CafePage(params('../x'))).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('permanently redirects a merged café', async () => {
    state.page = { kind: 'redirect', to: '/cafes/new' };
    await expect(CafePage(params('old'))).rejects.toThrow('REDIRECT:/cafes/new');
  });

  it('renders the café, its handle link and an empty drinks state', async () => {
    state.page = { kind: 'found', cafe, scores, drinks: [] };
    render(await CafePage(params('kurasu-bugis')));
    expect(screen.getByRole('heading', { level: 1, name: 'Kurasu' })).toBeTruthy();
    expect(screen.getByRole('link', { name: /@kurasu/ }).getAttribute('href')).toBe(
      'https://www.instagram.com/kurasu/'
    );
    expect(screen.getByText(/No drinks listed/)).toBeTruthy();
  });

  const photo = { url: 'https://x.test/c.jpg', credit: 'foodcnl' };

  it('shows the café photo with its credit and claims it in the structured data', async () => {
    state.page = { kind: 'found', cafe, photo, scores, drinks: [] };
    render(await CafePage(params('kurasu-bugis')));
    expect(screen.getByRole('img', { name: 'Photo of Kurasu' }).getAttribute('src')).toBe(
      photo.url
    );
    expect(screen.getByText('Photo: foodcnl')).toBeTruthy();
    expect(state.jsonLd).toHaveBeenCalledWith(expect.objectContaining({ photoUrl: photo.url }));
  });

  it('has no photo, credit or placeholder without one', async () => {
    state.page = { kind: 'found', cafe, photo: null, scores, drinks: [] };
    render(await CafePage(params('kurasu-bugis')));
    expect(screen.queryByRole('img', { name: /Photo of/ })).toBeNull();
    expect(screen.queryByText(/^Photo:/)).toBeNull();
    expect(state.jsonLd).toHaveBeenCalledWith(expect.objectContaining({ photoUrl: null }));
  });

  it('lists drinks with a link to each drink page', async () => {
    state.page = {
      kind: 'found',
      cafe,
      scores,
      drinks: [
        {
          id: 'd1',
          cafeId: 'c1',
          slug: 'hojicha-latte',
          name: 'Hojicha Latte',
          base: 'hojicha',
          style: 'latte',
          serving: 'both',
          price: 7.5,
          currency: 'SGD',
          photoUrl: null,
          photoCredit: null,
          teaProductId: null,
          status: 'approved',
          scores,
          cafe: { slug: 'kurasu-bugis', name: 'Kurasu', area: 'Bugis', citySlug: 'singapore' },
        },
      ],
    };
    render(await CafePage(params('kurasu-bugis')));
    expect(screen.getByRole('link', { name: /Hojicha Latte/ }).getAttribute('href')).toBe(
      '/cafes/kurasu-bugis/hojicha-latte'
    );
  });

  it('shows an Awaiting review banner and no score for a pending café', async () => {
    state.page = { kind: 'found', cafe: { ...cafe, status: 'pending' }, scores, drinks: [] };
    render(await CafePage(params('kurasu-bugis')));
    expect(screen.getByRole('status').textContent).toMatch(/Awaiting review/);
    expect(screen.queryByText(/Tasters/)).toBeNull();
  });

  it('shows no banner for a listed café', async () => {
    state.page = { kind: 'found', cafe, scores, drinks: [] };
    render(await CafePage(params('kurasu-bugis')));
    expect(screen.queryByText(/Awaiting review/)).toBeNull();
  });

  it('metadata gives the not-found title for a missing café', async () => {
    expect(await generateMetadata(params('nope'))).toEqual({ title: 'Café not found' });
  });

  it('metadata describes a found café', async () => {
    state.page = { kind: 'found', cafe, scores, drinks: [] };
    expect(await generateMetadata(params('kurasu-bugis'))).toEqual({ title: 'Kurasu' });
  });

  it('offers to log a drink, on the page and in the empty drinks state', async () => {
    state.page = { kind: 'found', cafe, scores, drinks: [] };
    render(await CafePage(params('kurasu-bugis')));
    expect(screen.getAllByRole('button', { name: 'Rate a drink here' })).toHaveLength(2);
  });

  it('offers no logging at a pending café to someone who did not add it', async () => {
    state.page = { kind: 'found', cafe: { ...cafe, status: 'pending' }, scores, drinks: [] };
    render(await CafePage(params('kurasu-bugis')));
    expect(screen.queryByRole('button', { name: 'Rate a drink here' })).toBeNull();
  });

  it('lets whoever added a pending café log a drink there', async () => {
    state.mine = true;
    state.page = { kind: 'found', cafe: { ...cafe, status: 'pending' }, scores, drinks: [] };
    render(await CafePage(params('kurasu-bugis')));
    expect(screen.getAllByRole('button', { name: 'Rate a drink here' })).toHaveLength(2);
  });

  it('links directions to the coordinates, opened safely in a new tab', async () => {
    state.page = { kind: 'found', cafe, scores, drinks: [] };
    render(await CafePage(params('kurasu-bugis')));
    const link = screen.getByRole('link', { name: 'Directions' });
    expect(link.getAttribute('href')).toBe(
      'https://www.google.com/maps/search/?api=1&query=1.3%2C103.85'
    );
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('links directions to the name and address when there are no coordinates', async () => {
    state.page = { kind: 'found', cafe: { ...cafe, lat: null, lng: null }, scores, drinks: [] };
    render(await CafePage(params('kurasu-bugis')));
    expect(screen.getByRole('link', { name: 'Directions' }).getAttribute('href')).toBe(
      'https://www.google.com/maps/search/?api=1&query=Kurasu%2C%201%20Bugis%20St'
    );
  });
});

const listing = (id: string, name: string, rated: boolean) => ({
  id,
  cafeId: 'c1',
  slug: `drink-${id}`,
  name,
  base: 'hojicha',
  style: 'latte',
  serving: 'both',
  price: 7.5,
  currency: 'SGD',
  photoUrl: null,
  photoCredit: null,
  teaProductId: null,
  status: 'approved',
  scores: rated ? { ...scores, tasterAvg: 4, tasterCount: 1 } : scores,
  cafe: { slug: 'kurasu-bugis', name: 'Kurasu', area: 'Bugis', citySlug: 'singapore' },
});

const verdict = (id: string, drink: ReturnType<typeof listing>) => ({
  drink,
  review: makeReview({
    id,
    productId: null,
    drinkId: drink.id,
    reviewerName: 'Mei',
    notes: `notes of ${id}`,
    byTrustedTaster: true,
  }),
});

const headings = () =>
  screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent);

describe('café page order', () => {
  const rated = { ...scores, tasterAvg: 4, tasterCount: 1 };

  it('says once that there are no ratings, with no score line', async () => {
    state.page = {
      kind: 'found',
      cafe,
      scores,
      drinks: [listing('d1', 'Hojicha Latte', false), listing('d2', 'Matcha Latte', false)],
    };
    render(await CafePage(params('kurasu-bugis')));
    expect(screen.getAllByText('No ratings here yet.')).toHaveLength(1);
    expect(screen.queryByText('Not yet rated')).toBeNull();
    expect(headings()).toEqual(['Drinks']);
    expect(screen.queryByRole('link', { name: 'Trusted tasters' })).toBeNull();
  });

  it('leads with the verdict, leaves its drink out of the list and puts the map last', async () => {
    const top = listing('d1', 'Hojicha Latte', true);
    const other = listing('d2', 'Matcha Latte', false);
    state.page = { kind: 'found', cafe, scores: rated, drinks: [top, other] };
    state.reviews = [verdict('r1', top)];
    render(await CafePage(params('kurasu-bugis')));

    expect(screen.queryByText('No ratings here yet.')).toBeNull();
    expect(screen.getByText('Taster score')).toBeTruthy();
    expect(headings()).toEqual(['Latest verdict', 'More drinks here']);
    expect(screen.getByRole('link', { name: 'Trusted tasters' })).toHaveAttribute(
      'href',
      '/tasters'
    );
    // The row's accessible name includes its badge and style, so headings are what tell drinks apart.
    expect(screen.getAllByRole('heading', { level: 3, name: 'Hojicha Latte' })).toHaveLength(1);
    const text = document.body.textContent ?? '';
    const order = ['Taster score', 'notes of r1', 'Rate a drink here', 'Matcha Latte', 'map'];
    const positions = order.map((part) => text.indexOf(part));
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    expect(positions[0]).toBeGreaterThan(-1);
  });

  it('lists the other verdicts after the drinks, newest first', async () => {
    const top = listing('d1', 'Hojicha Latte', true);
    const other = listing('d2', 'Matcha Latte', true);
    state.page = { kind: 'found', cafe, scores: rated, drinks: [top, other] };
    state.reviews = [verdict('r1', top), verdict('r2', other), verdict('r3', top)];
    render(await CafePage(params('kurasu-bugis')));

    expect(headings()).toEqual(['Latest verdict', 'More drinks here', 'More verdicts']);
    const text = document.body.textContent ?? '';
    const order = ['notes of r1', 'More drinks here', 'notes of r2', 'notes of r3', 'map'];
    const positions = order.map((part) => text.indexOf(part));
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    expect(positions[0]).toBeGreaterThan(-1);
  });

  it('lists a drink with only a community score above unrated ones, then by name', async () => {
    const community = {
      ...listing('d3', 'Matcha Latte', false),
      scores: { ...scores, communityAvg: 3, communityCount: 1 },
    };
    state.page = {
      kind: 'found',
      cafe,
      scores: { ...scores, communityAvg: 3, communityCount: 1 },
      drinks: [
        listing('d1', 'Hojicha Latte', false),
        listing('d2', 'Iced Hojicha', false),
        community,
      ],
    };
    render(await CafePage(params('kurasu-bugis')));
    expect(
      screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)
    ).toEqual(['Matcha Latte', 'Hojicha Latte', 'Iced Hojicha']);
  });

  it('drops the drinks section when the only drink is in the verdict', async () => {
    const only = listing('d1', 'Hojicha Latte', true);
    state.page = { kind: 'found', cafe, scores: rated, drinks: [only] };
    state.reviews = [verdict('r1', only)];
    render(await CafePage(params('kurasu-bugis')));
    expect(headings()).toEqual(['Latest verdict']);
    expect(screen.queryByText(/No drinks listed/)).toBeNull();
    expect(screen.getAllByRole('button', { name: 'Rate a drink here' })).toHaveLength(1);
  });
});
