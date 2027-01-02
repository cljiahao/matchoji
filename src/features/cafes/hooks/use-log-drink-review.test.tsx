// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { stubCanvas } from '../../../../test/support/canvas';
import { createFakeBrowserClient, makeSession } from '../../../../test/support/fake-browser-client';
import { createTestQueryClient } from '../../../../test/support/render';

const supabase = vi.hoisted(() => ({ current: null as unknown }));
vi.mock('@/integrations/supabase/client', () => ({ createClient: () => supabase.current }));

import { useLogDrinkReview } from './use-log-drink-review.mutation';
import { useUpdateDrinkReview } from './use-update-drink-review.mutation';

const input = {
  drinkId: 'd1',
  userId: 'u1',
  photo: null,
  stars: 4,
  notes: undefined,
  flavorNotes: [],
  tastedOn: '2026-11-05',
  disclosure: 'none' as const,
};

async function save(error: { message: string } | null) {
  supabase.current = createFakeBrowserClient({
    session: makeSession(),
    results: { reviews: { data: null, error } },
  }).client;
  const client: QueryClient = createTestQueryClient();
  client.setQueryData(['drink-wishlist', 'u1'], ['d1']);
  const { result } = renderHook(() => useLogDrinkReview(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
  await act(() => result.current.mutateAsync(input).catch(() => undefined));
  return client.getQueryState(['drink-wishlist', 'u1'])?.isInvalidated;
}

describe('useLogDrinkReview', () => {
  it('marks the saved drinks stale once a rating is saved', async () => {
    expect(await save(null)).toBe(true);
  });

  it('leaves them alone when the rating fails', async () => {
    expect(await save({ message: 'nope' })).toBe(false);
  });
});

describe('drink rating photos', () => {
  const original = new File(['x'], 'cup.png', { type: 'image/png' });
  const reviews = { data: [{ id: 'r1' }], error: null };

  function start() {
    const fake = createFakeBrowserClient({ session: makeSession(), results: { reviews } });
    supabase.current = fake.client;
    const client = createTestQueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    return { fake, wrapper };
  }

  function expectRedrawn(fake: ReturnType<typeof start>['fake']) {
    const [path, sent] = fake.upload.mock.calls[0] as [string, File];
    expect(path).toMatch(/^u1\/.+\.jpg$/);
    expect(sent).not.toBe(original);
    expect(sent.type).toBe('image/jpeg');
    expect(sent.size).toBe('redrawn'.length);
  }

  it('uploads the redrawn JPEG for a new rating', async () => {
    stubCanvas();
    const { fake, wrapper } = start();
    const { result } = renderHook(() => useLogDrinkReview(), { wrapper });

    await act(() => result.current.mutateAsync({ ...input, photo: original }));

    expectRedrawn(fake);
  });

  it('uploads the redrawn JPEG for an edited rating', async () => {
    stubCanvas();
    const { fake, wrapper } = start();
    const { result } = renderHook(() => useUpdateDrinkReview(), { wrapper });

    await act(() =>
      result.current.mutateAsync({
        ...input,
        reviewId: 'r1',
        currentPhotoUrl: null,
        photo: original,
      })
    );

    expectRedrawn(fake);
  });
});
