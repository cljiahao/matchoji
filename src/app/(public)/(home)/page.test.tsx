// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  cookie: undefined as string | undefined,
  user: null as { id: string } | null,
  latest: vi.fn(),
  lattes: vi.fn(),
  count: vi.fn(),
  saved: vi.fn(),
  teas: vi.fn(),
  feed: vi.fn(),
  log: vi.fn(),
}));

vi.mock('@/lib/errors/error-log-handler', () => ({
  logError: (...args: unknown[]) => state.log(...args),
}));

vi.mock('next/headers', () => ({
  cookies: async () => ({ get: () => (state.cookie ? { value: state.cookie } : undefined) }),
}));
vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));
vi.mock('next/server', () => ({ connection: vi.fn(async () => undefined) }));
vi.mock('@/integrations/supabase/server', () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: state.user } }) } }),
}));
vi.mock('@/components/widgets/log-dialog', () => ({
  LogDialog: () => <button>Rate a drink</button>,
}));
vi.mock('@/features/social', () => ({
  TastingFeed: () => <p>feed</p>,
  loadFeed: () => state.feed(),
}));
vi.mock('@/features/journal', () => ({
  listSavedDrinks: (...args: unknown[]) => state.saved(...args),
}));
vi.mock('@/features/products', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/products')>()),
  listProducts: (...args: unknown[]) => state.teas(...args),
}));
vi.mock('@/features/cafes', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/cafes')>()),
  RateFromList: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  RateFromListButton: ({ drink }: { drink: { name: string } }) => (
    <button aria-label={`Rate it: ${drink.name}`}>Rate it</button>
  ),
  listLatestTasterDrinkReviews: (...args: unknown[]) => state.latest(...args),
  listHomeLattes: (...args: unknown[]) => state.lattes(...args),
  countDrinks: (...args: unknown[]) => state.count(...args),
}));

import Home, { generateMetadata } from './page';

const scores = {
  tasterAvg: null,
  tasterCount: 0,
  tasterDisclosedCount: 0,
  communityAvg: null,
  communityCount: 0,
};

const drink = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  cafeId: 'c1',
  slug: id,
  name: `Drink ${id}`,
  base: 'hojicha',
  style: 'latte',
  serving: 'both',
  price: null,
  currency: 'SGD',
  photoUrl: null,
  photoCredit: null,
  teaProductId: null,
  status: 'approved',
  qualifies: false,
  scores,
  cafeLocation: { address: null, lat: null, lng: null },
  cafe: { slug: 'kurasu-bugis', name: 'Kurasu', area: 'Bugis', citySlug: 'singapore' },
  ...over,
});

const review = {
  id: 'r1',
  productId: null,
  drinkId: 'd1',
  reviewerName: 'Mei',
  authorId: 'u1',
  stars: 4.5,
  notes: 'Roasty',
  photoUrl: null,
  createdAt: '2026-11-05T00:00:00Z',
  flavorNotes: [],
  profile: {},
  prep: {},
  tastedOn: '2026-11-05',
  edition: { harvestYear: null, flush: null },
  byTrustedTaster: true,
  instagramUrl: 'https://www.instagram.com/p/abc/',
  disclosure: 'gifted',
  teaStrength: null,
  roast: null,
};

const search = (sp: Record<string, string> = {}) => ({ searchParams: Promise.resolve(sp) });
const show = async (sp?: Record<string, string>) => render(await Home(search(sp)));
const region = (name: string) => screen.getByRole('region', { name });
const noRegion = (name: string | RegExp) =>
  expect(screen.queryByRole('region', { name })).not.toBeInTheDocument();

beforeEach(() => {
  state.cookie = undefined;
  state.user = null;
  state.latest.mockReset().mockResolvedValue([]);
  state.lattes
    .mockReset()
    .mockImplementation(async (_client, { base }) => [drink(`${base}-1`, { base })]);
  state.count
    .mockReset()
    .mockImplementation(async (_client, { base }) => (base === 'hojicha' ? 12 : 1));
  state.saved.mockReset().mockResolvedValue([]);
  state.teas.mockReset().mockResolvedValue({ products: [], total: 34 });
  state.feed.mockReset().mockResolvedValue([]);
  state.log.mockReset();
});

describe('Home, signed out', () => {
  it('leads with the question it answers and the city switch', async () => {
    await show();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Find a hojicha or matcha worth the trip' })
    ).toBeInTheDocument();
    expect(
      screen.getByText('Drinks at real cafés in Singapore and JB, judged one by one.')
    ).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'City' })).toBeInTheDocument();
    expect(state.saved).not.toHaveBeenCalled();
    expect(state.feed).not.toHaveBeenCalled();
  });

  it('links the tiles, lists and strip, with real counts', async () => {
    await show();
    const tiles = screen.getByRole('list', { name: 'Browse by tea' });
    expect(within(tiles).getByRole('link', { name: /Hojicha\s*12 drinks/ })).toHaveAttribute(
      'href',
      '/drinks?city=singapore&base=hojicha'
    );
    expect(within(tiles).getByRole('link', { name: /Matcha\s*1 drink/ })).toHaveAttribute(
      'href',
      '/drinks?city=singapore&base=matcha'
    );
    for (const base of ['hojicha', 'matcha']) {
      const list = region(`${base === 'hojicha' ? 'Hojicha' : 'Matcha'} lattes`);
      expect(within(list).getByRole('link', { name: `All ${base} drinks` })).toHaveAttribute(
        'href',
        `/drinks?city=singapore&base=${base}`
      );
    }
    expect(
      within(region('Make it at home')).getByRole('link', { name: 'Browse 34 teas' })
    ).toHaveAttribute('href', '/explore');
    expect(screen.queryByText('Cafés by area')).not.toBeInTheDocument();
  });

  it('with no ratings shows real drinks and no verdict, saved list or feed', async () => {
    await show();
    expect(screen.getByRole('link', { name: /Drink hojicha-1/ })).toBeInTheDocument();
    noRegion('Latest verdict');
    noRegion('You want to try');
    noRegion('From people you follow');
  });

  it('shows the latest verdict with its disclosure, post and tasters link', async () => {
    state.latest.mockResolvedValue([{ review, drink: drink('d1') }]);
    await show();
    const verdict = region('Latest verdict');
    expect(state.latest.mock.calls[0][1]).toEqual({ city: 'singapore', limit: 1 });
    expect(within(verdict).getByRole('link', { name: 'Meet the tasters' })).toHaveAttribute(
      'href',
      '/tasters'
    );
    expect(within(verdict).getByText(/gifted/i)).toBeInTheDocument();
    expect(within(verdict).getByRole('link', { name: /see the post/i })).toBeInTheDocument();
    expect(within(verdict).getByRole('link', { name: 'Mei' })).toBeInTheDocument();
  });

  it('keeps the page when the verdict cannot be read', async () => {
    state.latest.mockRejectedValue(new Error('verdict down'));
    await show();
    noRegion('Latest verdict');
    expect(region('Hojicha lattes')).toBeInTheDocument();
    expect(state.log).toHaveBeenCalledWith('home.verdict', expect.any(Error));
  });

  it('never borrows the other city’s verdict', async () => {
    state.latest.mockImplementation(async (_client, { city }) =>
      city === 'johor-bahru' ? [{ review, drink: drink('d1') }] : []
    );
    await show({ city: 'singapore' });
    noRegion('Latest verdict');
    expect(state.latest).toHaveBeenCalledTimes(1);
  });

  it('says "Top" only when every drink shown is ranked', async () => {
    state.lattes.mockImplementation(async (_client, { base }) =>
      base === 'hojicha'
        ? [drink('a', { qualifies: true }), drink('b', { qualifies: true })]
        : [drink('c', { qualifies: true, base }), drink('d', { base })]
    );
    await show();
    expect(region('Top hojicha lattes')).toBeInTheDocument();
    expect(region('Matcha lattes')).toBeInTheDocument();
  });

  it('hides an empty list', async () => {
    state.lattes.mockImplementation(async (_client, { base }) =>
      base === 'matcha' ? [drink('m', { base })] : []
    );
    await show();
    noRegion(/hojicha lattes/i);
    expect(region('Matcha lattes')).toBeInTheDocument();
  });

  it('gives a city with no drinks one line and the rating button', async () => {
    state.count.mockResolvedValue(0);
    state.lattes.mockResolvedValue([]);
    await show({ city: 'johor-bahru' });
    expect(screen.getByText('No drinks listed in Johor Bahru yet.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Rate a drink' })).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Browse by tea' })).not.toBeInTheDocument();
    noRegion(/lattes/);
    expect(region('Make it at home')).toBeInTheDocument();
  });

  it('keeps the page when the tea count cannot be read', async () => {
    state.teas.mockRejectedValue(new Error('down'));
    await show();
    expect(
      within(region('Make it at home')).getByRole('link', { name: 'Browse teas' })
    ).toHaveAttribute('href', '/explore');
  });
});

describe('Home, signed in', () => {
  beforeEach(() => {
    state.user = { id: 'u1' };
  });

  it('asks what is next, with no line under it', async () => {
    await show();
    expect(
      screen.getByRole('heading', { level: 1, name: 'What are you drinking next?' })
    ).toBeInTheDocument();
    expect(screen.queryByText(/judged one by one/)).not.toBeInTheDocument();
    noRegion('You want to try');
  });

  it('shows up to four saved drinks of this city, each to rate or find', async () => {
    const all = [
      ...['s1', 's2', 's3', 's4', 's5'].map((id) => drink(id)),
      drink('jb', {
        cafe: { slug: 'jb', name: 'JB Café', area: null, citySlug: 'johor-bahru' },
      }),
    ];
    state.saved.mockImplementation(async (_client, _user, { city }) =>
      all.filter((d) => d.cafe.citySlug === city)
    );
    await show();
    const saved = region('You want to try');
    expect(state.saved.mock.calls[0].slice(1)).toEqual(['u1', { city: 'singapore' }]);
    expect(within(saved).getAllByRole('button', { name: /^Rate it: Drink s/ })).toHaveLength(4);
    expect(within(saved).queryByText('Drink jb')).not.toBeInTheDocument();
    expect(
      within(saved).getAllByRole('link', { name: /^Directions to Kurasu for Drink s/ })[0]
    ).toHaveAttribute(
      'href',
      'https://www.google.com/maps/search/?api=1&query=Kurasu%2C%20Bugis%2C%20Singapore'
    );
    // Between the tiles and the lists, so it is the first thing after choosing a tea.
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(headings[0]).toBe('You want to try');
  });

  it('sends directions to the café’s own coordinates', async () => {
    state.saved.mockResolvedValue([
      drink('s1', { cafeLocation: { address: '1 Bugis St', lat: 1.3, lng: 103.85 } }),
    ]);
    await show();
    expect(screen.getByRole('link', { name: 'Directions to Kurasu for Drink s1' })).toHaveAttribute(
      'href',
      'https://www.google.com/maps/search/?api=1&query=1.3%2C103.85'
    );
  });

  it('keeps the page when the followed feed cannot be read', async () => {
    state.feed.mockRejectedValue(new Error('feed down'));
    await show();
    noRegion('From people you follow');
    expect(region('Hojicha lattes')).toBeInTheDocument();
    expect(state.log).toHaveBeenCalledWith('home.feed', expect.any(Error));
  });

  it('keeps the page when the saved list cannot be read', async () => {
    state.saved.mockRejectedValue(new Error('down'));
    await show();
    noRegion('You want to try');
    expect(region('Hojicha lattes')).toBeInTheDocument();
  });

  it('puts "From people you follow" below the lists', async () => {
    state.feed.mockResolvedValue([{ id: 't1' }]);
    await show();
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(headings).toEqual([
      'Hojicha lattes',
      'Matcha lattes',
      'From people you follow',
      'Make it at home',
    ]);
  });
});

describe('Home city', () => {
  const cityRead = () => state.count.mock.calls.at(-1)![1].city;

  it('takes ?city= over the cookie', async () => {
    state.cookie = 'singapore';
    await show({ city: 'johor-bahru' });
    expect(cityRead()).toBe('johor-bahru');
    expect(state.lattes.mock.calls[0][1]).toMatchObject({ city: 'johor-bahru' });
  });

  it('takes the cookie over an unknown ?city=, then Singapore', async () => {
    state.cookie = 'johor-bahru';
    await show({ city: 'bogus' });
    expect(cityRead()).toBe('johor-bahru');
    state.cookie = undefined;
    await show({ city: 'bogus' });
    expect(cityRead()).toBe('singapore');
  });
});

describe('Home metadata', () => {
  it('has its own title and description rather than the layout default', async () => {
    const meta = await generateMetadata(search());
    expect(meta.title).toEqual({ absolute: expect.stringMatching(/^Matchoji · .+/) });
    expect(meta.description).toBeTruthy();
  });

  it('names a self-referencing canonical per city, from the query or cookie', async () => {
    for (const city of ['johor-bahru', 'singapore']) {
      expect((await generateMetadata(search({ city }))).alternates?.canonical).toBe(
        `/?city=${city}`
      );
    }
    state.cookie = 'johor-bahru';
    expect((await generateMetadata(search())).alternates?.canonical).toBe('/?city=johor-bahru');
  });
});
