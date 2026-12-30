import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

const src = join(process.cwd(), 'src');
// From an opening <Button to its closing tag or the next button, whichever comes first.
const SHRINKING_BUTTON = /<Button\b(?:(?!<\/Button>|<Button\b)[\s\S])*?:min-h-0/;

describe('button tap targets', () => {
  it('no button gives up its 44px height on wider screens', () => {
    const files = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter(
      (file) => file.endsWith('.tsx') && !file.endsWith('.test.tsx')
    );
    const offenders = files.filter((file) =>
      SHRINKING_BUTTON.test(readFileSync(join(src, file), 'utf8'))
    );
    expect(files.length).toBeGreaterThan(0);
    expect(offenders).toEqual([]);
  });
});
