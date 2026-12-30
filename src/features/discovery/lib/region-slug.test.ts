import { describe, expect, it } from 'vitest';

import { regionSlug } from './region-slug';

describe('regionSlug', () => {
  it('makes a URL-safe slug', () => {
    expect(regionSlug('Uji, Kyoto')).toBe('from-uji-kyoto');
    expect(regionSlug('Ōita')).toBe('from-oita');
    expect(regionSlug('京都')).toBe('from-region');
  });
});
