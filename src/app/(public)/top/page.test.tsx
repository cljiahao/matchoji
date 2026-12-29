// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  lists: vi.fn(),
  top: vi.fn(),
  ranked: vi.fn(),
  teaLists: new Set(['best-value-matcha', 'from-uji-kyoto']),
  cookie: undefined as string | undefined,
}));

vi.mock('next/headers', () => ({
  cookies: async () => ({ get: () => (state.cookie ? { value: state.cookie } : undefined) }),
}));

vi.mock('next/server', () => ({ connection: vi.fn(async () => undefined) }));
vi.mock('next/navigation', () => ({
  usePathname: () => '/top',
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
  permanentRedirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT ${url}`);
  },
}));
vi.mock('@/components/widgets/log-dialog', () => ({
  LogDialog: ({ trigger }: { trigger: React.ReactNode }) => trigger,
}));
vi.mock('@/integrations/supabase/server', () => ({ createClient: async () => ({}) }));
vi.mock('@/features/products', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/products')>()),
  listCatalogue: async () => [],
}));
vi.mock('@/features/discovery', () => ({
  findTopList: (_catalogue: unknown, slug: string) =>
    state.teaLists.has(slug) ? { slug } : undefined,
}));
vi.mock('@/features/cafes', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/cafes')>()),
  listTopDrinkLists: (...args: unknown[]) => state.lists(...args),
  listTopDrinksPage: (...args: unknown[]) => state.top(...args),
  listTopDrinks: (...args: unknown[]) => state.ranked(...args),
}));

import TopDrinksPage, { generateMetadata } from './[slug]/page';
import TopIndexPage, { generateMetadata as indexMetadata } from './page';

const scores = {
  tasterAvg: 4.5,
  tasterCount: 1,
  tasterDisclosedCount: 0,
  communityAvg: null,
  communityCount: 0,
};

const drink = (id: string, name: string) => ({
  id,
  cafeId: 'c1',
  slug: id,
  name,
  base: 'hojicha',
  style: 'latte',
  serving: 'both',
  price: null,
  currency: 'SGD',
  photoUrl: null,
  photoCredit: null,
  teaProductId: null,
  status: 'approved',
  scores,
  cafe: { slug: 'kurasu-bugis', name: 'Kurasu', area: 'Bugis', citySlug: 'singapore' },
});

const list = (city: string, cityName: string, count = 1) => ({
  slug: `${city}-hojicha-latte`,
  title: `Top hojicha lattes in ${cityName}`,
  city,
  base: 'hojicha',
  style: 'latte',
  count,
  drinks: [drink('d1', 'Hojicha Latte')],
});

const params = (slug: string, page?: string) => ({
  params: Promise.resolve({ slug }),
  searchParams: Promise.resolve(page === undefined ? {} : { page }),
});

const emptyPage = { drinks: [], total: 0, pageCount: 1 };
const pageOf = (drinks: ReturnType<typeof drink>[], total = drinks.length, pageCount = 1) => ({
  drinks,
  total,
  pageCount,
});

const search = (sp: Record<string, string> = {}) => ({ searchParams: Promise.resolve(sp) });

beforeEach(() => {
  state.cookie = undefined;
  state.lists.mockReset().mockResolvedValue([]);
  state.top.mockReset().mockResolvedValue(emptyPage);
  state.ranked.mockReset().mockResolvedValue([]);
});

describe('/top index', () => {
  const both = [list('singapore', 'Singapore', 4), list('johor-bahru', 'Johor Bahru')];
  // Every style ranked together, per base, for whichever city is asked for.
  const rankBoth = () =>
    state.ranked.mockImplementation(async (_client, { base }) => [drink(`all-${base}`, base)]);
  const byStyle = (city: string) => screen.queryByRole('region', { name: `By style in ${city}` });

  it('shows only the chosen city, with a switch to the other', async () => {
    state.lists.mockResolvedValue(both);
    rankBoth();
    render(await TopIndexPage(search()));

    const sg = screen.getByRole('region', { name: 'By style in Singapore' });
    expect(
      within(sg).getByRole('link', { name: 'Top hojicha lattes in Singapore' })
    ).toHaveAttribute('href', '/top/singapore-hojicha-latte');
    expect(within(sg).getByRole('link', { name: 'See all 4' })).toBeInTheDocument();
    expect(byStyle('Johor Bahru')).not.toBeInTheDocument();
    const cities = screen.getByRole('navigation', { name: 'City' });
    expect(within(cities).getByRole('link', { name: 'Johor Bahru' })).toHaveAttribute(
      'href',
      '/top?city=johor-bahru'
    );
    expect(screen.queryByText(/No top drinks/)).not.toBeInTheDocument();
  });

  it('picks the city from ?city=, then the cookie', async () => {
    state.lists.mockResolvedValue(both);
    rankBoth();
    state.cookie = 'johor-bahru';
    const byCookie = render(await TopIndexPage(search()));
    expect(byStyle('Johor Bahru')).toBeInTheDocument();
    byCookie.unmount();

    render(await TopIndexPage(search({ city: 'singapore' })));
    expect(byStyle('Singapore')).toBeInTheDocument();
  });

  it('ranks every style per base, including a drink no style list holds', async () => {
    state.ranked.mockImplementation(async (_client, { base }) =>
      base === 'matcha' ? [{ ...drink('o1', 'Matcha Tiramisu'), style: 'other' }] : []
    );
    render(await TopIndexPage(search()));

    const matcha = screen.getByRole('region', { name: 'Top matcha drinks in Singapore' });
    expect(within(matcha).getByRole('link', { name: /Matcha Tiramisu/ })).toBeInTheDocument();
    expect(within(matcha).getByRole('heading', { level: 2 })).toHaveAttribute('id', 'top-matcha');
    expect(screen.queryByRole('region', { name: /Top hojicha drinks/ })).not.toBeInTheDocument();
    expect(byStyle('Singapore')).not.toBeInTheDocument();
    expect(screen.queryByText(/No top drinks/)).not.toBeInTheDocument();
    expect(state.ranked.mock.calls.map((call) => call[1])).toEqual([
      { city: 'singapore', base: 'hojicha', limit: 20 },
      { city: 'singapore', base: 'matcha', limit: 20 },
    ]);
    expect(await indexMetadata(search())).not.toHaveProperty('robots');
  });

  it('asks to log a drink when the city has no lists, and still offers tea lists', async () => {
    state.lists.mockResolvedValue([list('singapore', 'Singapore')]);
    render(await TopIndexPage(search({ city: 'johor-bahru' })));
    expect(screen.getByText(/No top drinks in Johor Bahru yet/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Log a drink' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'City' })).toBeInTheDocument();
    const home = screen.getByRole('region', { name: 'At home' });
    expect(within(home).getByRole('link')).toHaveAttribute('href', '/top/teas');
  });
});

describe('/top/[slug]', () => {
  it('shows a drink list, numbered, from listTopDrinks for that city, base and style', async () => {
    state.top.mockResolvedValue(
      pageOf([drink('d1', 'Hojicha Latte'), drink('d2', 'Roasted Latte')])
    );
    render(await TopDrinksPage(params('johor-bahru-hojicha-latte')));

    expect(state.top.mock.calls[0].slice(1)).toEqual([
      { city: 'johor-bahru', base: 'hojicha', style: 'latte' },
      1,
    ]);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Top hojicha lattes in Johor Bahru' })
    ).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });

  it('old tea list slug redirects to /top/teas/<slug>', async () => {
    await expect(TopDrinksPage(params('best-value-matcha'))).rejects.toThrow(
      'NEXT_REDIRECT /top/teas/best-value-matcha'
    );
    await expect(TopDrinksPage(params('from-uji-kyoto'))).rejects.toThrow(
      'NEXT_REDIRECT /top/teas/from-uji-kyoto'
    );
    expect(state.top).not.toHaveBeenCalled();
  });

  it('does not redirect a slug that could point anywhere else', async () => {
    await expect(TopDrinksPage(params('//evil.example'))).rejects.toThrow('NEXT_NOT_FOUND');
    await expect(TopDrinksPage(params('..%2Fadmin'))).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('is not found, never redirected, for a well-formed slug that is no tea list', async () => {
    await expect(TopDrinksPage(params('totally-made-up'))).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('keeps a city with nothing ranked out of search and names a canonical per city', async () => {
    state.ranked.mockImplementation(async (_client, { city }) =>
      city === 'singapore' ? [drink('d1', 'Hojicha Latte')] : []
    );
    const sg = await indexMetadata(search());
    expect(sg).not.toHaveProperty('robots');
    expect(sg.alternates?.canonical).toBe('/top?city=singapore');
    const jb = await indexMetadata(search({ city: 'johor-bahru' }));
    expect(jb.robots).toEqual({ index: false });
    expect(jb.alternates?.canonical).toBe('/top?city=johor-bahru');
  });

  it('is not found for a known list with no qualifying drink', async () => {
    await expect(TopDrinksPage(params('singapore-matcha-float'))).rejects.toThrow('NEXT_NOT_FOUND');
    expect(await generateMetadata(params('singapore-matcha-float'))).toEqual({
      title: 'List not found',
    });
  });

  it('pages through every drink the index promised, numbering rows across pages', async () => {
    const rows = Array.from({ length: 5 }, (_, i) => drink(`d${i}`, `Latte ${i}`));
    state.top.mockResolvedValue(pageOf(rows, 25, 2));
    render(await TopDrinksPage(params('singapore-hojicha-latte', '2')));

    expect(state.top.mock.calls[0][2]).toBe(2);
    expect(screen.getByText(/Showing 21–25 of 25/)).toBeInTheDocument();
    expect(screen.getByText('21')).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'Pages' });
    expect(within(nav).getByRole('link', { name: 'Previous' })).toHaveAttribute(
      'href',
      '/top/singapore-hojicha-latte'
    );
    expect(within(nav).queryByRole('link', { name: 'Next' })).not.toBeInTheDocument();
  });

  it('links to the next page from the first and treats a bad page number as page 1', async () => {
    state.top.mockResolvedValue(pageOf([drink('d1', 'Latte')], 25, 2));
    render(await TopDrinksPage(params('singapore-hojicha-latte', 'abc')));
    expect(state.top.mock.calls[0][2]).toBe(1);
    expect(screen.getByRole('link', { name: 'Next' })).toHaveAttribute(
      'href',
      '/top/singapore-hojicha-latte?page=2'
    );
  });

  it('is not found past the last page', async () => {
    state.top.mockResolvedValue({ drinks: [], total: 25, pageCount: 2 });
    await expect(TopDrinksPage(params('singapore-hojicha-latte', '9'))).rejects.toThrow(
      'NEXT_NOT_FOUND'
    );
  });

  it('shows no pager for a single page', async () => {
    state.top.mockResolvedValue(pageOf([drink('d1', 'Latte')]));
    render(await TopDrinksPage(params('singapore-hojicha-latte')));
    expect(screen.queryByRole('navigation', { name: 'Pages' })).not.toBeInTheDocument();
  });

  it('titles the page', async () => {
    state.top.mockResolvedValue(pageOf([drink('d1', 'Hojicha Latte')]));
    expect(await generateMetadata(params('singapore-hojicha-latte'))).toMatchObject({
      title: 'Top hojicha lattes in Singapore',
    });
  });
});

describe('a retired iced latte address', () => {
  it('redirects to the latte list', async () => {
    await expect(
      TopDrinksPage({
        params: Promise.resolve({ slug: 'singapore-hojicha-iced-latte' }),
        searchParams: Promise.resolve({}),
      })
    ).rejects.toThrow('NEXT_REDIRECT /top/singapore-hojicha-latte');
  });
});
