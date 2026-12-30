import { describe, expect, it } from 'vitest';

import {
  drinkListSlug,
  drinksHref,
  drinksTitle,
  parseDrinkListSlug,
  retiredDrinkListKey,
  topTeasHref,
} from './drink-lists';

describe('drink lists', () => {
  it('builds slugs like singapore-hojicha-latte', () => {
    expect(drinkListSlug({ city: 'singapore', base: 'hojicha', style: 'latte' })).toBe(
      'singapore-hojicha-latte'
    );
    expect(drinkListSlug({ city: 'johor-bahru', base: 'matcha', style: 'float' })).toBe(
      'johor-bahru-matcha-float'
    );
  });

  it('parses only known slugs, so an old tea slug is not mistaken for a drink list', () => {
    expect(parseDrinkListSlug('johor-bahru-matcha-straight')).toEqual({
      city: 'johor-bahru',
      base: 'matcha',
      style: 'straight',
    });
    expect(parseDrinkListSlug('matcha')).toBeUndefined();
    expect(parseDrinkListSlug('singapore-matcha-other')).toBeUndefined();
  });

  it('sends a retired iced latte address to the latte list only', () => {
    expect(retiredDrinkListKey('johor-bahru-matcha-iced-latte')).toEqual({
      city: 'johor-bahru',
      base: 'matcha',
      style: 'latte',
    });
    expect(parseDrinkListSlug('johor-bahru-matcha-iced-latte')).toBeUndefined();
    expect(retiredDrinkListKey('singapore-matcha-latte')).toBeUndefined();
    expect(retiredDrinkListKey('tokyo-matcha-iced-latte')).toBeUndefined();
  });

  it('titles a filtered list in plain words, without claiming it is a ranking', () => {
    expect(drinksTitle({ city: 'singapore' })).toBe('Hojicha and matcha drinks in Singapore');
    expect(drinksTitle({ city: 'singapore', base: 'hojicha', style: 'latte' })).toBe(
      'Hojicha lattes in Singapore'
    );
    expect(drinksTitle({ city: 'singapore', style: 'latte' })).toBe(
      'Hojicha and matcha lattes in Singapore'
    );
    expect(drinksTitle({ city: 'johor-bahru', base: 'matcha', style: 'straight' })).toBe(
      'Straight matcha in Johor Bahru'
    );
    expect(drinksTitle({ city: 'singapore', base: 'matcha', style: 'float' })).toBe(
      'Matcha floats in Singapore'
    );
    expect(drinksTitle({ city: 'singapore', style: 'other' })).toBe(
      'Other hojicha and matcha drinks in Singapore'
    );
    expect(drinksTitle({ city: 'singapore', base: 'hojicha', area: 'Bugis' })).toBe(
      'Hojicha drinks in Bugis, Singapore'
    );
  });

  it('builds a shareable Drinks address from the chosen filters only', () => {
    expect(drinksHref({ city: 'singapore' })).toBe('/drinks?city=singapore');
    expect(
      drinksHref({
        city: 'johor-bahru',
        base: 'matcha',
        style: 'latte',
        area: 'Mount Austin',
        page: 2,
      })
    ).toBe('/drinks?city=johor-bahru&base=matcha&style=latte&area=Mount+Austin&page=2');
    expect(drinksHref({ city: 'singapore', page: 1 })).toBe('/drinks?city=singapore');
  });

  it('links tea lists to /top/teas', () => {
    expect(topTeasHref()).toBe('/top/teas');
  });
});
