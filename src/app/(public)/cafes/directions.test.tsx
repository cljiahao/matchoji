// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ cafe: null as unknown, drink: null as unknown }));

vi.mock('next/navigation', () => ({ notFound: vi.fn(), permanentRedirect: vi.fn() }));
vi.mock('@/integrations/supabase/server', () => ({ createClient: async () => ({}) }));
vi.mock('@/components/widgets/tea-map', () => ({ TeaMap: () => null }));
vi.mock('@/features/share', () => ({
  cafeJsonLd: () => ({}),
  cafeMetadata: () => ({}),
  drinkJsonLd: () => ({}),
  drinkMetadata: () => ({}),
  serializeJsonLd: () => '{}',
}));
vi.mock('@/features/journal', () => ({ SaveDrinkButton: () => null }));
vi.mock('@/features/cafes', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/cafes')>()),
  getCafePage: async () => state.cafe,
  getDrinkPage: async () => state.drink,
  latestTasterReviews: async () => [],
  listSimilarDrinks: async () => [],
  LogHere: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  LogHereButton: () => null,
  RateThisDrink: () => null,
}));

import DrinkPage from './[slug]/[drink]/page';
import CafePage from './[slug]/page';

const scores = {
  tasterAvg: null,
  tasterCount: 0,
  tasterDisclosedCount: 0,
  communityAvg: null,
  communityCount: 0,
};

async function links(location: { lat: number | null; lng: number | null; address: string }) {
  const cafe = {
    id: 'c1',
    slug: 'kurasu-bugis',
    name: 'Kurasu',
    citySlug: 'singapore',
    area: 'Bugis',
    instagramHandle: null,
    websiteUrl: null,
    status: 'approved',
    ...location,
  };
  state.cafe = { kind: 'found', cafe, scores, drinks: [] };
  state.drink = {
    kind: 'found',
    drink: {
      id: 'd1',
      cafeId: 'c1',
      slug: 'hojicha-latte',
      name: 'Hojicha Latte',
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
      cafe: { slug: cafe.slug, name: cafe.name, area: cafe.area, citySlug: cafe.citySlug },
    },
    cafeLocation: location,
    tasterReviews: [],
    communityReviews: [],
    teaProduct: null,
  };
  const href = () => screen.getByRole('link', { name: 'Directions' }).getAttribute('href');

  const view = render(await CafePage({ params: Promise.resolve({ slug: cafe.slug }) }));
  const fromCafe = href();
  view.unmount();
  render(await DrinkPage({ params: Promise.resolve({ slug: cafe.slug, drink: 'hojicha-latte' }) }));
  return [fromCafe, href()];
}

const at = (query: string) => `https://www.google.com/maps/search/?api=1&query=${query}`;

describe('directions from the café and drink pages', () => {
  it('both point at the coordinates', async () => {
    const link = at('1.3%2C103.85');
    expect(await links({ lat: 1.3, lng: 103.85, address: '1 Bugis St' })).toEqual([link, link]);
  });

  it('both search the address when there are no coordinates', async () => {
    const link = at('Kurasu%2C%201%20Bugis%20St');
    expect(await links({ lat: null, lng: null, address: '1 Bugis St' })).toEqual([link, link]);
  });
});
