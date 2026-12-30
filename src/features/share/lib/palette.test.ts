import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { OG } from './palette';

const css = readFileSync(join(process.cwd(), 'src/app/globals.css'), 'utf8');
const light = /^:root \{([^}]*)\}/m.exec(css)?.[1] ?? '';
const token = (name: string) => new RegExp(`--${name}: (#[0-9a-f]{3,8});`).exec(light)?.[1];

describe('share image palette', () => {
  it.each([
    ['matchaGreen', 'brand'],
    ['matchaJade', 'matcha'],
    ['hojichaAmber', 'hojicha'],
    ['onGreen', 'brand-foreground'],
    ['ink', 'black'],
    ['pageWhite', 'background'],
    ['shelfTile', 'tile'],
    ['mutedInk', 'muted-foreground'],
    ['hairline', 'border'],
    ['emptyStar', 'star-empty'],
  ] as const)('%s matches the light --%s in globals.css', (key, name) => {
    expect(OG[key]).toBe(token(name));
  });
});
