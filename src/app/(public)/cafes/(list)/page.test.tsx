// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  cookie: undefined as string | undefined,
  cafes: [] as unknown[],
  listCafes: vi.fn(),
}));

vi.mock('next/headers', () => ({
  cookies: async () => ({ get: () => (state.cookie ? { value: state.cookie } : undefined) }),
}));
vi.mock('next/navigation', () => ({
  usePathname: () => '/cafes',
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('@/integrations/supabase/server', () => ({ createClient: async () => ({}) }));
vi.mock('@/components/widgets/log-dialog', () => ({
  AddCafeCta: () => <button>Add a café</button>,
}));
vi.mock('@/components/widgets/tea-map', () => ({ TeaMap: () => <div>map</div> }));
vi.mock('@/features/cafes', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/cafes')>()),
  listCafes: (...args: unknown[]) => state.listCafes(...args),
}));

import CafesPage, { generateMetadata } from './page';

const cafe = (id: string, area: string | null) => ({
  id,
  slug: `cafe-${id}`,
  name: `Café ${id}`,
  citySlug: 'singapore',
  area,
  address: null,
  lat: 1.3,
  lng: 103.8,
  instagramHandle: null,
  websiteUrl: null,
  status: 'approved',
  drinkCount: 2,
  scores: {
    tasterAvg: null,
    tasterCount: 0,
    tasterDisclosedCount: 0,
    communityAvg: null,
    communityCount: 0,
  },
});

const search = (sp: Record<string, string> = {}) => ({ searchParams: Promise.resolve(sp) });

beforeEach(() => {
  state.cookie = undefined;
  state.listCafes.mockReset();
  state.listCafes.mockResolvedValue([cafe('1', 'Bugis'), cafe('2', 'Tiong Bahru')]);
});

describe('cafés page', () => {
  it('lists the café cards and area options for the default city', async () => {
    render(await CafesPage(search()));
    expect(state.listCafes).toHaveBeenLastCalledWith(expect.anything(), { city: 'singapore' });
    expect(screen.getByRole('link', { name: /Café 1/ }).getAttribute('href')).toBe('/cafes/cafe-1');
    expect(screen.getByRole('option', { name: 'Bugis' })).toBeTruthy();
  });

  it('does not repeat "Not yet rated" down the list', async () => {
    render(await CafesPage(search()));
    expect(screen.queryByText('Not yet rated')).toBeNull();
  });

  it('?city= beats the cookie', async () => {
    state.cookie = 'singapore';
    render(await CafesPage(search({ city: 'johor-bahru' })));
    expect(state.listCafes.mock.calls[0][1]).toMatchObject({ city: 'johor-bahru' });
  });

  it('falls back to the default city for an unknown ?city=', async () => {
    render(await CafesPage(search({ city: 'bogus' })));
    expect(state.listCafes.mock.calls[0][1]).toMatchObject({ city: 'singapore' });
  });

  it('uses the cookie without a query, and passes area and taster filters', async () => {
    state.cookie = 'johor-bahru';
    render(await CafesPage(search({ area: 'Bugis', taster: '1' })));
    expect(state.listCafes.mock.calls[0][1]).toEqual({
      city: 'johor-bahru',
      area: 'Bugis',
      tasterOnly: true,
    });
  });

  it('reads well with zero cafés', async () => {
    state.listCafes.mockResolvedValue([]);
    render(await CafesPage(search()));
    expect(screen.getByText(/No cafés listed in Singapore yet/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Add a café' })).toBeTruthy();
  });

  it('offers to clear filters that match nothing, keeping the city', async () => {
    state.listCafes.mockImplementation(async (_client, options) =>
      options.area ? [] : [cafe('1', 'Bugis')]
    );
    render(await CafesPage(search({ city: 'johor-bahru', area: 'Orchard' })));
    expect(screen.getByText(/No cafés match those filters/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Clear filters' }).getAttribute('href')).toBe(
      '/cafes?city=johor-bahru'
    );
    expect(screen.getByRole('button', { name: 'Add a café' })).toBeTruthy();
  });

  it('keeps "Add a café" once cafés exist', async () => {
    render(await CafesPage(search()));
    expect(screen.getByRole('button', { name: 'Add a café' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Clear filters' })).toBeNull();
  });

  it('shows no filters, map or "no match" for a city with no cafés', async () => {
    state.listCafes.mockResolvedValue([]);
    render(await CafesPage(search({ area: 'Bugis', taster: '1' })));
    expect(screen.queryByRole('form', { name: 'Filter cafés' })).toBeNull();
    expect(screen.queryByText('map')).toBeNull();
    expect(screen.getByText(/No cafés listed in Singapore yet/)).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Clear filters' })).toBeNull();
  });

  it('shows the map only when a café has coordinates', async () => {
    const unpinned = { ...cafe('1', 'Bugis'), lat: null, lng: null };
    state.listCafes.mockResolvedValue([unpinned]);
    const view = render(await CafesPage(search()));
    expect(screen.queryByText('map')).toBeNull();
    expect(screen.getByRole('link', { name: /Café 1/ })).toBeTruthy();
    view.unmount();

    state.listCafes.mockResolvedValue([unpinned, cafe('2', 'Bugis')]);
    render(await CafesPage(search()));
    expect(screen.getByText('map')).toBeTruthy();
  });

  it('keeps every area on offer under the taster filter', async () => {
    state.listCafes.mockImplementation(async (_client, options) =>
      options.tasterOnly ? [] : [cafe('1', 'Bugis'), cafe('2', 'Orchard')]
    );
    render(await CafesPage(search({ taster: '1' })));
    expect(screen.getByRole('option', { name: 'Orchard' })).toBeTruthy();
  });

  it('announces the result count, in a region that survives each filter change', async () => {
    const byArea: Record<string, unknown[]> = { Bugis: [cafe('1', 'Bugis')], Nowhere: [] };
    state.listCafes.mockImplementation(async (_client, options) =>
      options.area ? byArea[options.area] : [cafe('1', 'Bugis'), cafe('2', 'Orchard')]
    );
    const view = render(await CafesPage(search()));
    const status = screen.getByRole('status');
    expect(status.getAttribute('aria-live')).toBe('polite');
    expect(status.textContent).toBe('2 cafés in Singapore');

    view.rerender(await CafesPage(search({ area: 'Bugis' })));
    expect(screen.getByRole('status')).toBe(status);
    expect(status.textContent).toBe('1 café in Singapore, Bugis');

    view.rerender(await CafesPage(search({ area: 'Nowhere', taster: '1' })));
    expect(screen.getByRole('status')).toBe(status);
    expect(status.textContent).toBe('0 cafés in Singapore, Nowhere, taster-reviewed only');
  });

  it('hides a filter that could not leave out any café', async () => {
    const tasted = (id: string) => {
      const row = cafe(id, 'Bugis');
      return { ...row, scores: { ...row.scores, tasterCount: 1, tasterAvg: 4 } };
    };
    state.listCafes.mockResolvedValue([tasted('1'), tasted('2')]);
    render(await CafesPage(search()));
    expect(screen.queryByRole('combobox', { name: 'Area' })).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it('keeps a filter that can leave a café out', async () => {
    const row = cafe('1', 'Bugis');
    state.listCafes.mockResolvedValue([
      { ...row, scores: { ...row.scores, tasterCount: 1, tasterAvg: 4 } },
      cafe('2', null),
    ]);
    render(await CafesPage(search()));
    expect(screen.getByRole('combobox', { name: 'Area' })).toBeTruthy();
    expect(screen.getByRole('checkbox')).toBeTruthy();
  });
});

describe('cafés page metadata', () => {
  it('names a self-referencing canonical per city', async () => {
    const sg = await generateMetadata(search({ city: 'singapore' }));
    const jb = await generateMetadata(search({ city: 'johor-bahru' }));
    expect(sg.alternates?.canonical).toBe('/cafes?city=singapore');
    expect(jb.alternates?.canonical).toBe('/cafes?city=johor-bahru');
  });

  it('follows the cookie, then the default, when there is no ?city=', async () => {
    state.cookie = 'johor-bahru';
    expect((await generateMetadata(search())).alternates?.canonical).toBe(
      '/cafes?city=johor-bahru'
    );
    state.cookie = undefined;
    expect((await generateMetadata(search({ city: 'bogus' }))).alternates?.canonical).toBe(
      '/cafes?city=singapore'
    );
  });

  it('is indexable when the city has cafés', async () => {
    expect((await generateMetadata(search())).robots).toBeUndefined();
  });

  it('is noindex while the city has no cafés', async () => {
    state.listCafes.mockResolvedValue([]);
    expect((await generateMetadata(search())).robots).toEqual({ index: false });
  });
});
