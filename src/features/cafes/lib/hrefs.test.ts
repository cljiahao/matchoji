import { describe, expect, it } from 'vitest';

import { drinkHref as reviewsDrinkHref } from '@/features/reviews';

import { cafeHref, cityHref, directionsHref, drinkHref } from './hrefs';

describe('hrefs', () => {
  it('builds café and drink links', () => {
    expect(cafeHref('kurasu-bugis')).toBe('/cafes/kurasu-bugis');
    expect(drinkHref('kurasu-bugis', 'hojicha-latte')).toBe('/cafes/kurasu-bugis/hojicha-latte');
  });

  it('names a city page by its query form', () => {
    expect(cityHref('/cafes', 'johor-bahru')).toBe('/cafes?city=johor-bahru');
    expect(cityHref('/', 'singapore')).toBe('/?city=singapore');
  });

  it('shares the single drinkHref implementation with reviews', () => {
    expect(drinkHref).toBe(reviewsDrinkHref);
  });
});

describe('directionsHref', () => {
  const at = (query: string) => `https://www.google.com/maps/search/?api=1&query=${query}`;

  it('points at the coordinates when known', () => {
    expect(directionsHref({ name: 'Kurasu', lat: 1.3, lng: 103.85 })).toBe(at('1.3%2C103.85'));
  });

  it('falls back to the name and address', () => {
    expect(directionsHref({ name: 'Kurasu', address: '1 Bugis St', area: 'Bugis' })).toBe(
      at('Kurasu%2C%201%20Bugis%20St')
    );
  });

  it('falls back to the name, area and city without an address', () => {
    expect(directionsHref({ name: 'Kurasu', area: null, cityName: 'Singapore' })).toBe(
      at('Kurasu%2C%20Singapore')
    );
  });
});
