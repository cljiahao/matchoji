// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ page: { kind: 'missing' } as unknown, mine: false }));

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
  cafeJsonLd: () => ({}),
  cafeMetadata: () => ({ title: 'Kurasu' }),
  serializeJsonLd: () => '{}',
}));
vi.mock('@/features/cafes', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/cafes')>()),
  getCafePage: async () => state.page,
  latestTasterReviews: async () => [],
  isMyCafe: async () => state.mine,
  // The dialog these belong to is covered by their own tests.
  LogHere: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  LogHereButton: () => <button>Log a drink here</button>,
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
    expect(screen.getAllByRole('button', { name: 'Log a drink here' })).toHaveLength(2);
  });

  it('offers no logging at a pending café to someone who did not add it', async () => {
    state.page = { kind: 'found', cafe: { ...cafe, status: 'pending' }, scores, drinks: [] };
    render(await CafePage(params('kurasu-bugis')));
    expect(screen.queryByRole('button', { name: 'Log a drink here' })).toBeNull();
  });

  it('lets whoever added a pending café log a drink there', async () => {
    state.mine = true;
    state.page = { kind: 'found', cafe: { ...cafe, status: 'pending' }, scores, drinks: [] };
    render(await CafePage(params('kurasu-bugis')));
    expect(screen.getAllByRole('button', { name: 'Log a drink here' })).toHaveLength(2);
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
