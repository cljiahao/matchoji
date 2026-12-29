import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createFakeSupabase } from '../../../../../../test/support/fake-supabase';

const supabase = vi.hoisted(() => ({ current: null as unknown }));
vi.mock('@/integrations/supabase/server', () => ({ createClient: async () => supabase.current }));

import TeaListPage from './page';

const UJI = '9b0c1c2e-3f4a-4b5c-8d9e-0f1a2b3c4d5e';
const open = (slug: string) => TeaListPage({ params: Promise.resolve({ slug }) });

// Next's redirect and not-found travel as errors whose digest carries the target and status.
const digestOf = async (slug: string) =>
  open(slug).then(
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

describe('/top/teas/[slug]', () => {
  it.each([
    ['matcha', '/explore?category=matcha'],
    ['hojicha', '/explore?category=hojicha'],
    ['best-value-matcha', '/explore?category=matcha&sort=bestvalue'],
    ['best-value-hojicha', '/explore?category=hojicha&sort=bestvalue'],
    ['from-uji-kyoto', `/explore?region=${UJI}`],
  ])('redirects %s permanently to %s', async (slug, target) => {
    expect(await digestOf(slug)).toBe(`NEXT_REDIRECT;replace;${target};308;`);
  });

  it('never reads ratings, so the answer does not change as teas are rated', async () => {
    await digestOf('matcha');
    await digestOf('from-uji-kyoto');
    expect(calls.filter((c) => c.method === 'from').map((c) => c.table)).toEqual(['regions']);
  });

  it.each(['junk', 'from-nowhere', 'best-value-sencha', 'constructor'])(
    'stays not found for %s',
    async (slug) => {
      expect(await digestOf(slug)).toBe('NEXT_HTTP_ERROR_FALLBACK;404');
    }
  );
});
