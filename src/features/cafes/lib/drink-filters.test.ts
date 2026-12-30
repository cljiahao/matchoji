import { describe, expect, it } from 'vitest';

import { readDrinkFilters } from './drink-filters';

describe('readDrinkFilters', () => {
  it('reads every filter from the query', () => {
    expect(
      readDrinkFilters(
        { city: 'johor-bahru', base: 'matcha', style: 'latte', area: 'Mount Austin', page: '3' },
        undefined
      )
    ).toEqual({
      city: 'johor-bahru',
      base: 'matcha',
      style: 'latte',
      area: 'Mount Austin',
      page: 3,
    });
  });

  it('takes the city from the query, then the cookie, then Singapore', () => {
    expect(readDrinkFilters({ city: 'singapore' }, 'johor-bahru').city).toBe('singapore');
    expect(readDrinkFilters({}, 'johor-bahru').city).toBe('johor-bahru');
    expect(readDrinkFilters({}, undefined).city).toBe('singapore');
    expect(readDrinkFilters({ city: 'tokyo' }, 'nowhere').city).toBe('singapore');
  });

  it.each([
    { base: 'sencha', style: 'soup', area: '', page: 'two' },
    { base: ['matcha'], style: ['latte'], area: ['Bugis'], page: ['2'] },
    { area: 'x'.repeat(81), page: '0' },
    { page: '-1' },
    { page: '1.5' },
  ])('ignores unusable values %#', (query) => {
    expect(readDrinkFilters(query, undefined)).toEqual({ city: 'singapore', page: 1 });
  });
});
