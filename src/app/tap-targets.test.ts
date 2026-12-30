import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

const src = join(process.cwd(), 'src');
// The marketplace is parked and ui/ is CLI-managed.
const SKIPPED = ['features/marketplace/', 'components/ui/'];
// Unprefixed only: a height that starts at a breakpoint leaves phones short.
const TALL = /(?<![\w:-])(?:min-h-11|h-11|h-12)(?![\w-])/;
const SHRINKS = /:min-h-0(?![\w-])/;

// The opening tag up to its own `>`, stepping over the ones inside braces and strings.
function buttonTags(source: string): string[] {
  return [...source.matchAll(/<Button\b/g)].map(({ index }) => {
    let depth = 0;
    let quote = '';
    let end = index;
    for (; end < source.length; end++) {
      const char = source[end];
      if (quote) {
        if (char === quote) quote = '';
      } else if (`"'\``.includes(char)) quote = char;
      else if (char === '{') depth++;
      else if (char === '}') depth--;
      else if (char === '>' && depth === 0) break;
    }
    return source.slice(index, end + 1);
  });
}

describe('button tap targets', () => {
  it('every Button has a 44px height at all widths', () => {
    const buttons = readdirSync(src, { recursive: true, encoding: 'utf8' })
      .filter((file) => file.endsWith('.tsx') && !file.endsWith('.test.tsx'))
      .filter((file) => !SKIPPED.some((folder) => file.startsWith(folder)))
      .flatMap((file) =>
        buttonTags(readFileSync(join(src, file), 'utf8')).map((tag) => ({ file, tag }))
      );
    const short = buttons.filter(({ tag }) => !TALL.test(tag) || SHRINKS.test(tag));

    expect(buttons.length).toBeGreaterThan(0);
    expect(short).toEqual([]);
  });
});
