import { describe, expect, it } from 'vitest';

import { foldSpelling, mergeSpellings, spellingVariants } from './tea-spelling';

describe('spellingVariants', () => {
  it.each(['hojicha', 'Houjicha', 'HŌJICHA', 'ho\u0304jicha'])(
    'offers every spelling of %j',
    (q) => {
      expect(spellingVariants(q).map((v) => v.toLowerCase())).toEqual([
        'hojicha',
        'houjicha',
        'hōjicha',
      ]);
    }
  );

  it('rewrites the word inside a longer query and keeps the rest', () => {
    expect(spellingVariants('Iced Houjicha latte')).toEqual([
      'Iced hojicha latte',
      'Iced houjicha latte',
      'Iced hōjicha latte',
    ]);
  });

  it.each(['hoj', 'houj', 'Hōj'])('offers every spelling of the half-typed %j', (q) => {
    expect(spellingVariants(q)).toEqual(['hoj', 'houj', 'hōj']);
  });

  it('leaves any other query as typed', () => {
    expect(spellingVariants('matcha latte')).toEqual(['matcha latte']);
  });
});

describe('foldSpelling', () => {
  it('reads all three spellings as one', () => {
    expect(['Hojicha', 'HOUJICHA', 'Hōjicha'].map(foldSpelling)).toEqual([
      'hojicha',
      'hojicha',
      'hojicha',
    ]);
  });
});

describe('mergeSpellings', () => {
  const row = (id: string, name: string) => ({ id, name });

  it('orders by name whatever the spelling, without repeats, up to the limit', () => {
    const merged = mergeSpellings(
      [
        [row('1', 'Hojicha A'), row('3', 'Hojicha C')],
        [row('2', 'Houjicha B'), row('1', 'Hojicha A')],
      ],
      (r) => r.id,
      2
    );
    expect(merged.map((r) => r.id)).toEqual(['1', '2']);
  });

  it('keeps the database order when there was only one spelling to ask for', () => {
    const rows = [row('2', 'b'), row('1', 'a')];
    expect(mergeSpellings([rows], (r) => r.id, 8)).toEqual(rows);
  });
});
