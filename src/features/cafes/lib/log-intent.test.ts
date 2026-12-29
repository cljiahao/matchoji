import { describe, expect, it } from 'vitest';

import { logReturnPath, readLogIntent, withoutLogIntent } from './log-intent';

describe('log intent in the URL', () => {
  it('adds itself to the current page without losing the query', () => {
    expect(
      logReturnPath({ pathname: '/explore', search: '?q=uji' }, { log: 'drink', logCafe: 'kissa' })
    ).toBe('/explore?q=uji&log=drink&logCafe=kissa');
  });

  it('reads back what it wrote', () => {
    expect(readLogIntent('?log=drink&logCafe=kissa&logDrink=latte')).toEqual({
      log: 'drink',
      logCafe: 'kissa',
      logDrink: 'latte',
    });
  });

  it('ignores anything that is not a known intent or slug', () => {
    expect(readLogIntent('')).toBeNull();
    expect(readLogIntent('?log=delete')).toBeNull();
    expect(readLogIntent('?log=drink&logCafe=../x')).toEqual({ log: 'drink' });
  });

  it('strips only its own params', () => {
    expect(withoutLogIntent({ pathname: '/a', search: '?q=1&log=drink&logCafe=x' })).toBe('/a?q=1');
    expect(withoutLogIntent({ pathname: '/a', search: '?log=tea' })).toBe('/a');
  });
});
