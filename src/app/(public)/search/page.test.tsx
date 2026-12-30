// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ search: vi.fn(), teas: vi.fn() }));

vi.mock('next/navigation', () => ({ usePathname: () => '/search' }));
vi.mock('@/integrations/supabase/server', () => ({ createClient: async () => ({}) }));
vi.mock('@/components/layout/navbar', () => ({
  SiteSearchForm: ({ defaultValue }: { defaultValue?: string }) => (
    <input aria-label="Search cafés, drinks and teas" defaultValue={defaultValue} />
  ),
}));
vi.mock('@/components/widgets/log-dialog', () => ({
  LogDialog: ({ trigger }: { trigger: React.ReactNode }) => trigger,
}));
vi.mock('@/features/cafes', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/cafes')>()),
  searchSite: (...args: unknown[]) => state.search(...args),
}));
vi.mock('@/features/products', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/products')>()),
  listProducts: (...args: unknown[]) => state.teas(...args),
  ProductRow: ({ product }: { product: { id: string; name: string } }) => (
    <a href={`/products/${product.id}`}>{product.name}</a>
  ),
}));

import SearchPage, { generateMetadata } from './page';

const scores = {
  tasterAvg: null,
  tasterCount: 0,
  tasterDisclosedCount: 0,
  communityAvg: null,
  communityCount: 0,
};
const cafe = {
  id: 'c1',
  slug: 'kissa',
  name: 'Kissa',
  citySlug: 'johor-bahru',
  area: 'Mount Austin',
  lat: null,
  lng: null,
  drinkCount: 1,
  scores,
};
const drink = {
  id: 'd1',
  slug: 'hojicha-latte',
  name: 'Hojicha latte',
  base: 'hojicha',
  style: 'latte',
  serving: 'hot',
  price: null,
  currency: 'MYR',
  scores,
  cafe: { slug: 'kissa', name: 'Kissa', area: null, citySlug: 'johor-bahru' },
};

const search = (q?: string | string[]) => ({
  searchParams: Promise.resolve(q === undefined ? {} : { q }),
});

beforeEach(() => {
  state.search.mockReset().mockResolvedValue({ cafes: [], drinks: [] });
  state.teas.mockReset().mockResolvedValue({ products: [], total: 0 });
});

describe('search page', () => {
  it('lists cafés and drinks before teas, each linked', async () => {
    state.search.mockResolvedValue({ cafes: [cafe], drinks: [drink] });
    state.teas.mockResolvedValue({ products: [{ id: 'p1', name: 'Kettl Hojicha' }], total: 12 });

    render(await SearchPage(search('  kissa ')));

    expect(state.search.mock.calls[0][1]).toBe('kissa');
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Cafés',
      'Drinks',
      'Teas',
    ]);
    const cafes = screen.getByRole('region', { name: 'Cafés' });
    expect(within(cafes).getByRole('link')).toHaveAttribute('href', '/cafes/kissa');
    expect(within(cafes).getByText(/Johor Bahru/)).toBeInTheDocument();
    const drinks = screen.getByRole('region', { name: 'Drinks' });
    expect(within(drinks).getByRole('link')).toHaveAttribute('href', '/cafes/kissa/hojicha-latte');
    expect(within(drinks).getByText(/Johor Bahru/)).toBeInTheDocument();
    const teas = screen.getByRole('region', { name: 'Teas' });
    expect(within(teas).getByRole('link', { name: 'Kettl Hojicha' })).toHaveAttribute(
      'href',
      '/products/p1'
    );
    expect(within(teas).getByRole('link', { name: 'See all 12 teas' })).toHaveAttribute(
      'href',
      '/explore?q=kissa'
    );
  });

  it('says when teas match but no café or drink does', async () => {
    state.teas.mockResolvedValue({ products: [{ id: 'p1', name: 'Kettl' }], total: 1 });
    render(await SearchPage(search('kettl')));
    expect(screen.getByText('No cafés or drinks match “kettl” yet.')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Teas' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /See all/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Cafés' })).not.toBeInTheDocument();
  });

  it('gives somewhere to go when nothing matches', async () => {
    render(await SearchPage(search('latte')));
    expect(screen.getByRole('heading', { name: 'Nothing matches “latte”' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Rate a drink' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Browse cafés' })).toHaveAttribute('href', '/cafes');
    expect(screen.getByRole('link', { name: 'Explore teas' })).toHaveAttribute('href', '/explore');
    expect(screen.getByRole('textbox')).toHaveValue('latte');
  });

  it.each([undefined, '', ['a', 'b'], '%%'])('reads nothing for q=%j', async (q) => {
    render(await SearchPage(search(q)));
    expect(state.search).not.toHaveBeenCalled();
    expect(state.teas).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { level: 1, name: 'Search' })).toBeInTheDocument();
  });

  it('cuts an over-long query to 80 characters', async () => {
    render(await SearchPage(search('a'.repeat(200))));
    expect(state.search.mock.calls[0][1]).toHaveLength(80);
  });

  it('is noindex', async () => {
    expect((await generateMetadata(search('latte'))).robots).toEqual({ index: false });
    expect((await generateMetadata(search())).robots).toEqual({ index: false });
  });
});
