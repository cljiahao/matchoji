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
vi.mock('@/features/share', () => ({
  drinkJsonLd: () => ({}),
  drinkMetadata: () => ({ title: 'Hojicha Latte' }),
  serializeJsonLd: () => '{}',
}));
vi.mock('@/features/cafes', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/cafes')>()),
  getDrinkPage: async () => state.page,
  listSimilarDrinks: async () => [],
  isMyDrink: async () => state.mine,
  RateThisDrink: () => <button>Rate it</button>,
}));

vi.mock('@/features/journal', () => ({
  SaveDrinkButton: ({ drinkId }: { drinkId: string }) => (
    <button data-drink={drinkId}>Want to try</button>
  ),
}));

import DrinkPage, { generateMetadata } from './page';

const scores = {
  tasterAvg: 4.5,
  tasterCount: 1,
  tasterDisclosedCount: 1,
  communityAvg: 3.5,
  communityCount: 1,
};
const drink = {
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
  teaProductId: 'p1',
  status: 'approved',
  scores,
  cafe: { slug: 'kurasu-bugis', name: 'Kurasu', area: 'Bugis', citySlug: 'singapore' },
};
const review = (id: string, name: string, taster: boolean) => ({
  id,
  productId: null,
  drinkId: 'd1',
  reviewerName: name,
  authorId: null,
  stars: 4,
  notes: `notes by ${name}`,
  photoUrl: null,
  createdAt: '2026-11-05T00:00:00Z',
  flavorNotes: [],
  profile: {},
  prep: { method: null, doseG: null, waterMl: null, waterTempC: null },
  tastedOn: '2026-11-05',
  edition: { harvestYear: null, flush: null },
  byTrustedTaster: taster,
  instagramUrl: taster ? 'https://www.instagram.com/p/abc/' : null,
  disclosure: taster ? 'gifted' : 'none',
  teaStrength: null,
  roast: null,
});

const params = (slug: string, d: string) => ({ params: Promise.resolve({ slug, drink: d }) });

beforeEach(() => {
  state.page = { kind: 'missing' };
  state.mine = false;
});

describe('drink page', () => {
  it('notFound for an unknown drink', async () => {
    await expect(DrinkPage(params('a', 'b'))).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('notFound for malformed slugs', async () => {
    await expect(DrinkPage(params('a', 'B B'))).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('redirects permanently, e.g. a rejected drink to its café', async () => {
    state.page = { kind: 'redirect', to: '/cafes/kurasu-bugis' };
    await expect(DrinkPage(params('kurasu-bugis', 'x'))).rejects.toThrow(
      'REDIRECT:/cafes/kurasu-bugis'
    );
  });

  it('renders taster block before community', async () => {
    state.page = {
      kind: 'found',
      drink,
      tasterReviews: [review('r1', 'Mei', true)],
      communityReviews: [review('r2', 'Ken', false)],
      teaProduct: { id: 'p1', name: 'Hojicha Powder' },
    };
    render(await DrinkPage(params('kurasu-bugis', 'hojicha-latte')));
    const text = document.body.textContent ?? '';
    expect(text.indexOf('notes by Mei')).toBeGreaterThan(-1);
    expect(text.indexOf('notes by Mei')).toBeLessThan(text.indexOf('notes by Ken'));
    expect(screen.getByRole('heading', { level: 1, name: 'Hojicha Latte' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Hojicha Powder' }).getAttribute('href')).toBe(
      '/products/p1'
    );
    expect(screen.getByRole('link', { name: 'See the post on Instagram' })).toBeTruthy();
  });

  it('shows the drink photo with alt text and its credit', async () => {
    state.page = {
      kind: 'found',
      drink: { ...drink, photoUrl: 'https://x.test/d.jpg', photoCredit: '@mei' },
      tasterReviews: [],
      communityReviews: [],
      teaProduct: null,
    };
    render(await DrinkPage(params('kurasu-bugis', 'hojicha-latte')));
    expect(screen.getByRole('img', { name: 'Hojicha Latte at Kurasu' }).getAttribute('src')).toBe(
      'https://x.test/d.jpg'
    );
    expect(screen.getByText('Photo: @mei')).toBeTruthy();
  });

  const unrated = {
    tasterAvg: null,
    tasterCount: 0,
    tasterDisclosedCount: 0,
    communityAvg: null,
    communityCount: 0,
  };
  const found = (over: Record<string, unknown>) => ({
    kind: 'found',
    drink: { ...drink, teaProductId: null, ...over },
    cafeLocation: { lat: null, lng: null, address: null },
    tasterReviews: [],
    communityReviews: [],
    teaProduct: null,
  });
  const inOrder = (...parts: string[]) => {
    const text = document.body.textContent ?? '';
    const positions = parts.map((part) => text.indexOf(part));
    expect(positions[0]).toBeGreaterThan(-1);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  };

  it('puts the scores, then save, directions and rate, under the band', async () => {
    state.page = found({});
    render(await DrinkPage(params('kurasu-bugis', 'hojicha-latte')));
    inOrder('Taster score', 'Community score', 'Want to try', 'Directions', 'Rate it');
    expect(screen.getByRole('button', { name: 'Want to try' }).dataset.drink).toBe('d1');
    expect(screen.queryByText('Not yet rated')).toBeNull();
  });

  it('says once that an unrated drink is not yet rated', async () => {
    state.page = found({ scores: unrated });
    render(await DrinkPage(params('kurasu-bugis', 'hojicha-latte')));
    expect(screen.getAllByText('Not yet rated')).toHaveLength(1);
    expect(screen.queryByText(/No reviews yet/)).toBeNull();
    inOrder('Not yet rated', 'Want to try', 'Directions', 'Rate it');
  });

  it('links directions to the café by name, area and city', async () => {
    state.page = found({});
    render(await DrinkPage(params('kurasu-bugis', 'hojicha-latte')));
    expect(screen.getByRole('link', { name: 'Directions' }).getAttribute('href')).toBe(
      'https://www.google.com/maps/search/?api=1&query=Kurasu%2C%20Bugis%2C%20Singapore'
    );
  });

  it('offers no save button on a pending drink, even to whoever added it', async () => {
    state.page = found({ status: 'pending' });
    state.mine = true;
    render(await DrinkPage(params('kurasu-bugis', 'hojicha-latte')));
    expect(screen.queryByRole('button', { name: 'Want to try' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Directions' })).toBeTruthy();
  });

  it('shows an Awaiting review banner and hides rating for a pending drink', async () => {
    state.page = {
      kind: 'found',
      drink: { ...drink, status: 'pending' },
      tasterReviews: [],
      communityReviews: [],
      teaProduct: null,
    };
    render(await DrinkPage(params('kurasu-bugis', 'hojicha-latte')));
    expect(screen.getByRole('status').textContent).toMatch(/Awaiting review/);
    expect(screen.queryByText('Not yet rated')).toBeNull();
    expect(screen.queryByRole('button', { name: /rate/i })).toBeNull();
    expect(screen.queryByRole('link', { name: /rate/i })).toBeNull();
  });

  it('metadata', async () => {
    expect(await generateMetadata(params('a', 'b'))).toEqual({ title: 'Drink not found' });
    state.page = {
      kind: 'found',
      drink,
      tasterReviews: [],
      communityReviews: [],
      teaProduct: null,
    };
    expect(await generateMetadata(params('a', 'b'))).toEqual({ title: 'Hojicha Latte' });
  });

  const pending = {
    kind: 'found',
    drink: { ...drink, status: 'pending' },
    tasterReviews: [],
    communityReviews: [],
    teaProduct: null,
  };

  it('lets whoever added a pending drink rate it', async () => {
    state.page = pending;
    state.mine = true;
    render(await DrinkPage(params('kurasu-bugis', 'hojicha-latte')));
    expect(screen.getByRole('button', { name: 'Rate it' })).toBeTruthy();
    expect(screen.getByRole('status').textContent).toMatch(/You can rate it now/);
  });

  it('shows no Rate button on a pending drink to anyone else', async () => {
    state.page = pending;
    render(await DrinkPage(params('kurasu-bugis', 'hojicha-latte')));
    expect(screen.queryByRole('button', { name: 'Rate it' })).toBeNull();
  });
});
