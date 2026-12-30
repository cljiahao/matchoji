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

describe('the café name carried to the add-café form', () => {
  it('survives the round trip and is dropped when blank or too long', () => {
    const path = logReturnPath(
      { pathname: '/', search: '' },
      { log: 'add-cafe', logName: 'A & B' }
    );
    expect(readLogIntent(path.slice(1))).toEqual({ log: 'add-cafe', logName: 'A & B' });
    expect(readLogIntent('?log=add-cafe&logName=+')).toEqual({ log: 'add-cafe' });
    expect(readLogIntent(`?log=add-cafe&logName=${'x'.repeat(81)}`)).toEqual({ log: 'add-cafe' });
    expect(withoutLogIntent({ pathname: '/', search: path.slice(1) })).toBe('/');
  });
});
