// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  cookie: undefined as string | undefined,
  listDrinksPage: vi.fn(),
  listDrinkFilterOptions: vi.fn(),
}));

vi.mock('next/headers', () => ({
  cookies: async () => ({ get: () => (state.cookie ? { value: state.cookie } : undefined) }),
}));
vi.mock('next/navigation', () => ({
  usePathname: () => '/drinks',
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('@/integrations/supabase/server', () => ({ createClient: async () => ({}) }));
vi.mock('@/components/widgets/log-dialog', () => ({
  LogDialog: ({ trigger }: { trigger: React.ReactNode }) => trigger,
}));
vi.mock('@/features/journal', () => ({
  SaveDrinkButton: ({ drinkId, compact }: { drinkId: string; compact?: boolean }) => (
    <button data-compact={compact}>Want to try {drinkId}</button>
  ),
}));
vi.mock('@/features/cafes', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/cafes')>()),
  listDrinksPage: (...args: unknown[]) => state.listDrinksPage(...args),
  listDrinkFilterOptions: (...args: unknown[]) => state.listDrinkFilterOptions(...args),
}));

import DrinksPage, { generateMetadata } from './page';

const unrated = {
  tasterAvg: null,
  tasterCount: 0,
  tasterDisclosedCount: 0,
  communityAvg: null,
  communityCount: 0,
};

const drink = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  cafeId: 'c1',
  slug: `drink-${id}`,
  name: `Drink ${id}`,
  base: 'hojicha',
  style: 'latte',
  serving: 'iced',
  price: 7.5,
  currency: 'SGD',
  photoUrl: null,
  photoCredit: null,
  teaProductId: null,
  status: 'approved',
  scores: unrated,
  cafe: { slug: 'kurasu', name: 'Kurasu', area: 'Bugis', citySlug: 'singapore' },
  qualifies: false,
  ...extra,
});

const rated = (id: string) =>
  drink(id, { qualifies: true, scores: { ...unrated, tasterAvg: 4.5, tasterCount: 1 } });

const found = (drinks: unknown[], extra: Record<string, unknown> = {}) => ({
  drinks,
  total: drinks.length,
  pageCount: 1,
  page: 1,
  ...extra,
});

const options = { styles: ['latte', 'float'], areas: ['Bugis', 'Tiong Bahru'] };

const search = (sp: Record<string, string> = {}) => ({ searchParams: Promise.resolve(sp) });
const show = async (sp: Record<string, string> = {}) => render(await DrinksPage(search(sp)));

beforeEach(() => {
  state.cookie = undefined;
  state.listDrinksPage.mockReset();
  state.listDrinksPage.mockResolvedValue(found([drink('1')]));
  state.listDrinkFilterOptions.mockReset();
  state.listDrinkFilterOptions.mockResolvedValue(options);
});

const asked = () => state.listDrinksPage.mock.lastCall?.[1];

describe('drinks page', () => {
  it('is headed Drinks and reads the default city', async () => {
    await show();
    expect(screen.getByRole('heading', { level: 1, name: 'Drinks' })).toBeTruthy();
    expect(asked()).toEqual({ city: 'singapore', page: 1 });
  });

  it('takes the city from ?city= before the cookie, and from the cookie without it', async () => {
    state.cookie = 'johor-bahru';
    await show();
    expect(asked()).toMatchObject({ city: 'johor-bahru' });
    await show({ city: 'singapore' });
    expect(asked()).toMatchObject({ city: 'singapore' });
  });

  it.each([
    [{ base: 'matcha' }],
    [{ style: 'float' }],
    [{ area: 'Bugis' }],
    [{ base: 'hojicha', style: 'latte', area: 'Tiong Bahru' }],
  ])('passes the filters %o to the list', async (filters) => {
    await show(filters);
    expect(asked()).toEqual({ city: 'singapore', page: 1, ...filters });
  });

  it('asks for options for the chosen tea, and ignores an area the city does not have', async () => {
    await show({ base: 'matcha', area: 'Atlantis', style: 'soup' });
    expect(state.listDrinkFilterOptions).toHaveBeenCalledWith(expect.anything(), {
      city: 'singapore',
      base: 'matcha',
    });
    expect(asked()).toEqual({ city: 'singapore', base: 'matcha', page: 1 });
  });

  it('keeps an area that has drinks, but none of the chosen tea', async () => {
    state.listDrinkFilterOptions.mockImplementation(async (_: unknown, { base }) =>
      base ? { styles: ['latte'], areas: ['Bugis'] } : options
    );
    state.listDrinksPage.mockResolvedValue(found([]));
    await show({ base: 'matcha', area: 'Tiong Bahru' });
    expect(asked()).toMatchObject({ area: 'Tiong Bahru' });
    expect(screen.getByText('No drinks match these filters.')).toBeTruthy();
    // Not offered for matcha, but still shown as the current choice.
    expect(screen.getByRole('combobox', { name: 'Area' })).toHaveProperty('value', 'Tiong Bahru');
  });

  it('shows each drink with café, area and price, and no score text when unrated', async () => {
    await show();
    const row = screen.getByRole('link', { name: /Drink 1/ });
    expect(row.getAttribute('href')).toBe('/cafes/kurasu/drink-1');
    expect(row.textContent).toContain('Kurasu · Bugis');
    expect(row.textContent).toContain('7.50');
    expect(row.textContent).not.toMatch(/rated|review|Taster|Community/);
  });

  it('puts a save button beside each row, not inside its link', async () => {
    state.listDrinksPage.mockResolvedValue(found([drink('1'), drink('2')]));
    await show();
    const buttons = screen.getAllByRole('button', { name: /Want to try/ });
    expect(buttons.map((b) => b.textContent)).toEqual(['Want to try 1', 'Want to try 2']);
    expect(buttons.every((b) => b.dataset.compact === 'true' && !b.closest('a'))).toBe(true);
  });

  it('numbers only qualifying drinks, carrying on across pages', async () => {
    state.listDrinksPage.mockResolvedValue(
      found([rated('a'), rated('b'), drink('c')], { total: 43, pageCount: 3, page: 2 })
    );
    await show({ page: '2' });
    const rows = within(screen.getByRole('list', { name: 'Drinks' })).getAllByRole('listitem');
    expect(rows.map((r) => r.textContent?.match(/Rank \d+/)?.[0])).toEqual([
      'Rank 21',
      'Rank 22',
      undefined,
    ]);
  });

  it('heads the rows with a hidden level-two heading', async () => {
    await show();
    expect(screen.getByRole('heading', { level: 2, name: 'Results' })).toHaveClass('sr-only');
  });

  it('pages with the filters kept, and says which rows are shown', async () => {
    state.listDrinksPage.mockResolvedValue(
      found([drink('1')], { total: 41, pageCount: 3, page: 2 })
    );
    await show({ base: 'hojicha', page: '2' });
    expect(screen.getByText('Showing 21–21 of 41')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Previous' }).getAttribute('href')).toBe(
      '/drinks?city=singapore&base=hojicha'
    );
    expect(screen.getByRole('link', { name: 'Next' }).getAttribute('href')).toBe(
      '/drinks?city=singapore&base=hojicha&page=3'
    );
    // Short words would otherwise make targets narrower than 44px.
    for (const name of ['Previous', 'Next']) {
      expect(screen.getByRole('link', { name }).className).toMatch(/min-w-11/);
    }
  });

  it('leads a page past the end back to the last page', async () => {
    state.listDrinksPage.mockResolvedValue(found([], { total: 41, pageCount: 3, page: 9 }));
    await show({ style: 'latte', page: '9' });
    expect(screen.getByText('There is no page 9.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Go to page 3' }).getAttribute('href')).toBe(
      '/drinks?city=singapore&style=latte&page=3'
    );
    expect(screen.queryByRole('navigation', { name: 'Pages' })).toBeNull();
    expect(screen.queryByText('No drinks match these filters.')).toBeNull();
  });

  it('says when nothing matches and clears the filters, keeping the city', async () => {
    state.listDrinksPage.mockResolvedValue(found([], { page: 4 }));
    await show({ city: 'johor-bahru', base: 'matcha', page: '4' });
    expect(screen.getByText('No drinks match these filters.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Clear filters' }).getAttribute('href')).toBe(
      '/drinks?city=johor-bahru'
    );
  });

  it('offers to rate a drink in a city with none, and no filters', async () => {
    state.listDrinksPage.mockResolvedValue(found([]));
    state.listDrinkFilterOptions.mockResolvedValue({ styles: [], areas: [] });
    await show({ city: 'johor-bahru', base: 'matcha' });
    expect(screen.getByText('No drinks listed in Johor Bahru yet.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Rate a drink' })).toBeTruthy();
    expect(screen.queryByRole('form', { name: 'Filter drinks' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Clear filters' })).toBeNull();
  });

  it('keeps tea and style, but not area or page, when the city changes', async () => {
    await show({ base: 'matcha', style: 'latte', area: 'Bugis', page: '1' });
    expect(screen.getByRole('link', { name: 'Johor Bahru' }).getAttribute('href')).toBe(
      '/drinks?city=johor-bahru&base=matcha&style=latte'
    );
  });
});

describe('drinks page metadata', () => {
  it('names the filters, and keeps only city and tea in the canonical address', async () => {
    state.cookie = 'johor-bahru';
    state.listDrinksPage.mockResolvedValue(
      found([drink('1')], { total: 30, pageCount: 2, page: 2 })
    );
    const meta = await generateMetadata(
      search({ base: 'hojicha', style: 'latte', area: 'Bugis', page: '2' })
    );
    expect(meta.title).toBe('Hojicha lattes in Bugis, Johor Bahru, page 2');
    expect(meta.description).toContain('Hojicha lattes in Bugis, Johor Bahru');
    expect(meta.alternates?.canonical).toBe('/drinks?city=johor-bahru&base=hojicha');
    expect(meta.robots).toBeUndefined();
  });

  it('keeps a page past the end out of search', async () => {
    state.listDrinksPage.mockResolvedValue(found([], { total: 41, pageCount: 3, page: 99 }));
    const meta = await generateMetadata(search({ page: '99' }));
    expect(meta.robots).toEqual({ index: false });
  });

  it('keeps a combination with no drinks out of search', async () => {
    state.listDrinksPage.mockResolvedValue(found([]));
    const meta = await generateMetadata(search({ style: 'float' }));
    expect(meta.robots).toEqual({ index: false });
  });
});
