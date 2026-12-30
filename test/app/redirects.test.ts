import { describe, expect, it } from 'vitest';

import nextConfig from '../../next.config';

describe('retired pages', () => {
  it('redirect permanently (308) to their replacements', async () => {
    expect(await nextConfig.redirects?.()).toEqual([
      { source: '/top', destination: '/drinks', permanent: true },
      { source: '/top/teas', destination: '/explore', permanent: true },
      { source: '/regions/supply', destination: '/regions#supply', permanent: true },
    ]);
  });
});
