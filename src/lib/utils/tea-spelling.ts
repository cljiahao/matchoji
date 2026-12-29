// "hojicha", "houjicha" and "hōjicha" are one tea. Searches accept any of them; names are shown
// as stored. The rule matches the word only up to its "j", so a half-typed "houj" counts too.
const HOJ = /h(?:ō|ou|o)j/giu;
const SPELLINGS = ['hoj', 'houj', 'hōj'];

// A macron can arrive as a separate combining mark, which would not match the ō above.
const compose = (text: string) => text.normalize('NFC');

// The terms to search for: every spelling of what was typed, or just the term as typed.
export function spellingVariants(term: string): string[] {
  const composed = compose(term);
  if (composed.search(HOJ) === -1) return [term];
  return SPELLINGS.map((spelling) => composed.replace(HOJ, spelling));
}

export const foldSpelling = (text: string): string =>
  compose(text).toLowerCase().replace(HOJ, 'hoj');

// Each spelling is read with its own limit, then the lists are merged by name as if all were
// spelled alike, so how a café spells the tea never decides whether its drink makes the cut.
export function mergeSpellings<T extends { name: string }>(
  lists: T[][],
  idOf: (item: T) => string,
  limit: number
): T[] {
  if (lists.length === 1) return lists[0].slice(0, limit);
  const unique = new Map(lists.flat().map((item) => [idOf(item), item]));
  return [...unique.values()]
    .sort(
      (a, b) =>
        foldSpelling(a.name).localeCompare(foldSpelling(b.name)) || idOf(a).localeCompare(idOf(b))
    )
    .slice(0, limit);
}
