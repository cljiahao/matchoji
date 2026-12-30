import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createFakeSupabase } from '../../../../../test/support/fake-supabase';

const supabase = vi.hoisted(() => ({ current: null as unknown }));
vi.mock('@/integrations/supabase/server', () => ({ createClient: async () => supabase.current }));

import TopSlugPage from './page';

const UJI = '9b0c1c2e-3f4a-4b5c-8d9e-0f1a2b3c4d5e';

// Next's redirect and not-found travel as errors whose digest carries the target and status.
const digestOf = async (slug: string) =>
  TopSlugPage({ params: Promise.resolve({ slug }) }).then(
    () => 'rendered',
    (error: { digest?: string }) => error.digest
  );

let calls: ReturnType<typeof createFakeSupabase>['calls'];

beforeEach(() => {
  const fake = createFakeSupabase({
    regions: { data: [{ id: UJI, name: 'Uji, Kyoto' }], error: null },
  });
  supabase.current = fake.client;
  calls = fake.calls;
});

describe('/top/[slug]', () => {
  it.each([
    ['singapore-hojicha-latte', '/drinks?city=singapore&base=hojicha&style=latte'],
    ['johor-bahru-matcha-float', '/drinks?city=johor-bahru&base=matcha&style=float'],
    ['johor-bahru-hojicha-straight', '/drinks?city=johor-bahru&base=hojicha&style=straight'],
    ['singapore-matcha-iced-latte', '/drinks?city=singapore&base=matcha&style=latte'],
  ])('redirects %s permanently, without reading whether it has drinks', async (slug, target) => {
    expect(await digestOf(slug)).toBe(`NEXT_REDIRECT;replace;${target};308;`);
    expect(calls).toEqual([]);
  });

  it.each([
    ['matcha', '/explore?category=matcha'],
    ['best-value-hojicha', '/explore?category=hojicha&sort=bestvalue'],
    ['from-uji-kyoto', `/explore?region=${UJI}`],
  ])('sends the old tea list %s straight to Teas', async (slug, target) => {
    expect(await digestOf(slug)).toBe(`NEXT_REDIRECT;replace;${target};308;`);
  });

  it.each(['junk', 'singapore-hojicha-other', 'from-nowhere', 'constructor'])(
    'stays not found for %s',
    async (slug) => {
      expect(await digestOf(slug)).toBe('NEXT_HTTP_ERROR_FALLBACK;404');
    }
  );
});
