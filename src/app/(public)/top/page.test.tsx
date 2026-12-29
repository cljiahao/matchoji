// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  lists: vi.fn(),
  top: vi.fn(),
  teaLists: new Set(['best-value-matcha', 'from-uji-kyoto']),
}));

vi.mock('next/server', () => ({ connection: vi.fn(async () => undefined) }));
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
  permanentRedirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT ${url}`);
  },
}));
vi.mock('@/components/widgets/log-dialog', () => ({
  AddCafeCta: () => <button>Add a café</button>,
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

beforeEach(() => {
  state.lists.mockReset().mockResolvedValue([]);
  state.top.mockReset().mockResolvedValue(emptyPage);
});

describe('/top index', () => {
  it('lists drink tops per city', async () => {
    state.lists.mockResolvedValue([
      list('singapore', 'Singapore', 4),
      list('johor-bahru', 'Johor Bahru'),
    ]);
    render(await TopIndexPage());

    const sg = screen.getByRole('region', { name: 'Singapore' });
    expect(
      within(sg).getByRole('link', { name: 'Top hojicha lattes in Singapore' })
    ).toHaveAttribute('href', '/top/singapore-hojicha-latte');
    expect(within(sg).getByRole('link', { name: 'See all 4' })).toBeInTheDocument();
    const jb = screen.getByRole('region', { name: 'Johor Bahru' });
    expect(within(jb).queryByRole('link', { name: /See all/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/No top drinks yet/)).not.toBeInTheDocument();
  });

  it('says so with no lists yet, and still offers tea lists under At home', async () => {
    render(await TopIndexPage());
    expect(screen.getByText(/No top drinks yet/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add a café' })).toBeInTheDocument();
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

  it('keeps an empty /top out of search and indexes it once it has lists', async () => {
    state.lists.mockResolvedValue([]);
    expect(await indexMetadata()).toMatchObject({ robots: { index: false } });
    state.lists.mockResolvedValue([list('singapore', 'Singapore')]);
    expect(await indexMetadata()).not.toHaveProperty('robots');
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
