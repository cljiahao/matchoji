import { describe, expect, it, vi } from 'vitest';

const marketplace = vi.hoisted(() => ({ enabled: false }));
vi.mock('@/lib/constants/env', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/constants/env')>()),
  get MARKETPLACE_ENABLED() {
    return marketplace.enabled;
  },
}));

import { createFakeSupabase } from '../../../../test/support/fake-supabase';
import {
  describeNotification,
  listNotifications,
  markAllRead,
  notificationHref,
  type Notification,
} from './notifications-service';
import {
  addComment,
  deleteComment,
  loadReactions,
  reportContent,
  setLiked,
} from './reactions-service';

describe('loadReactions', () => {
  it('counts likes, marks the viewer’s, and names commenters', async () => {
    const { client } = createFakeSupabase({
      review_likes: {
        data: [
          { review_id: 'r1', user_id: 'me' },
          { review_id: 'r1', user_id: 'u2' },
        ],
        error: null,
      },
      review_comments: {
        data: [
          {
            id: 'c1',
            review_id: 'r2',
            user_id: 'u2',
            body: 'Lovely',
            created_at: '2026-10-05T00:00:00Z',
          },
        ],
        error: null,
      },
      public_profiles: { data: [{ id: 'u2', display_name: 'Ben' }], error: null },
    });
    const reactions = await loadReactions(client, ['r1', 'r2'], 'me');
    expect(reactions.r1).toEqual({ likes: 2, liked: true, comments: [] });
    expect(reactions.r2.comments).toEqual([
      expect.objectContaining({ id: 'c1', authorName: 'Ben', body: 'Lovely' }),
    ]);
  });

  it('reads nothing for a tea without reviews', async () => {
    const { client, calls } = createFakeSupabase({});
    expect(await loadReactions(client, [], null)).toEqual({});
    expect(calls).toEqual([]);
  });

  it('throws when a read fails', async () => {
    const error = new Error('down');
    const { client } = createFakeSupabase({
      review_likes: { data: null, error },
      review_comments: { data: [], error: null },
    });
    await expect(loadReactions(client, ['r1'], null)).rejects.toBe(error);
  });
});

describe('reaction writes', () => {
  it('like, unlike, comment, delete and report as the caller', async () => {
    const ok = { data: null, error: null };
    const { client, calls } = createFakeSupabase({
      review_likes: ok,
      review_comments: [
        {
          data: { id: 'c1', review_id: 'r1', user_id: 'me', body: 'Nice', created_at: 'x' },
          error: null,
        },
        ok,
      ],
      content_reports: ok,
    });
    await setLiked(client, 'me', 'r1', true);
    await setLiked(client, 'me', 'r1', false);
    await addComment(client, 'r1', '  Nice  ');
    await deleteComment(client, 'c1');
    await reportContent(client, 'comment', 'c9', ' Spam ');

    expect(calls.filter((c) => ['insert', 'delete'].includes(c.method))).toEqual([
      { table: 'review_likes', method: 'insert', args: [{ review_id: 'r1', user_id: 'me' }] },
      { table: 'review_likes', method: 'delete', args: [] },
      { table: 'review_comments', method: 'insert', args: [{ review_id: 'r1', body: 'Nice' }] },
      { table: 'review_comments', method: 'delete', args: [] },
      {
        table: 'content_reports',
        method: 'insert',
        args: [{ target_type: 'comment', target_id: 'c9', reason: 'Spam' }],
      },
    ]);
  });

  it('surface a refusal', async () => {
    const error = new Error('row-level security');
    const { client } = createFakeSupabase({ review_comments: { data: null, error } });
    await expect(addComment(client, 'r1', 'hi')).rejects.toBe(error);
  });
});

describe('notifications', () => {
  const base: Notification = {
    id: 1,
    kind: 'follow',
    actorId: 'u2',
    actorName: 'Ben',
    reviewId: null,
    productId: null,
    drinkPath: null,
    cafePath: null,
    body: null,
    read: false,
    createdAt: '2026-10-05T00:00:00Z',
  };

  it('lists the reader’s latest with actor names and marks them read', async () => {
    const { client, calls } = createFakeSupabase({
      notifications: [
        {
          data: [
            {
              id: 1,
              kind: 'like',
              actor_id: 'u2',
              review_id: 'r1',
              product_id: 'p1',
              body: null,
              read_at: null,
              created_at: '2026-10-05T00:00:00Z',
            },
          ],
          error: null,
        },
        { data: null, error: null },
      ],
      public_profiles: { data: [{ id: 'u2', display_name: 'Ben' }], error: null },
    });
    const [n] = await listNotifications(client);
    expect(n).toMatchObject({ kind: 'like', actorName: 'Ben', read: false, productId: 'p1' });
    await markAllRead(client, 'me');
    expect(calls).toContainEqual({ table: 'notifications', method: 'is', args: ['read_at', null] });
  });

  it('describe themselves and link somewhere useful', () => {
    expect(describeNotification(base)).toBe('Ben started following you.');
    expect(notificationHref(base)).toBe('/u/u2');
    expect(describeNotification({ ...base, kind: 'like', productId: 'p1' })).toBe(
      'Ben liked your tasting.'
    );
    expect(notificationHref({ ...base, kind: 'like', productId: 'p1' })).toBe('/products/p1');
    expect(describeNotification({ ...base, kind: 'comment', body: 'Nice' })).toBe(
      'Ben commented: “Nice”'
    );
    expect(
      describeNotification({
        ...base,
        kind: 'tea_reviewed',
        actorName: null,
        body: 'Hoshi is now in the catalogue.',
      })
    ).toBe('Hoshi is now in the catalogue.');
    expect(notificationHref({ ...base, kind: 'shop_reviewed', actorId: null })).toBe('/account');
    marketplace.enabled = true;
    try {
      expect(notificationHref({ ...base, kind: 'shop_reviewed', actorId: null })).toBe('/sell');
    } finally {
      marketplace.enabled = false;
    }
    expect(notificationHref({ ...base, kind: 'report_resolved', actorId: null })).toBeNull();
  });
});

describe('drink and café notifications', () => {
  const base: Notification = {
    id: 1,
    kind: 'like',
    actorId: 'u2',
    actorName: 'Ben',
    reviewId: 'r1',
    productId: null,
    drinkPath: null,
    cafePath: null,
    body: null,
    read: false,
    createdAt: '2026-10-05T00:00:00Z',
  };

  it('notificationHref for drink like → drink page', () => {
    expect(notificationHref({ ...base, drinkPath: '/cafes/kurasu/hojicha-latte' })).toBe(
      '/cafes/kurasu/hojicha-latte'
    );
  });

  it('links a café decision to the café', () => {
    expect(notificationHref({ ...base, kind: 'cafe_reviewed', cafePath: '/cafes/kurasu' })).toBe(
      '/cafes/kurasu'
    );
  });

  it('describeNotification drink_reviewed', () => {
    expect(
      describeNotification({
        ...base,
        kind: 'drink_reviewed',
        actorName: null,
        body: 'Hojicha Latte is now listed.',
      })
    ).toBe('Hojicha Latte is now listed.');
  });

  it('resolves drink and café slugs when listing', async () => {
    const { client } = createFakeSupabase({
      notifications: {
        data: [
          {
            id: 1,
            kind: 'like',
            actor_id: 'u2',
            review_id: 'r1',
            product_id: null,
            drink_id: 'd1',
            cafe_id: null,
            body: null,
            read_at: null,
            created_at: '2026-10-05T00:00:00Z',
          },
          {
            id: 2,
            kind: 'cafe_reviewed',
            actor_id: null,
            review_id: null,
            product_id: null,
            drink_id: null,
            cafe_id: 'c2',
            body: 'Kopi is now listed.',
            read_at: null,
            created_at: '2026-10-04T00:00:00Z',
          },
        ],
        error: null,
      },
      public_profiles: { data: [{ id: 'u2', display_name: 'Ben' }], error: null },
      drinks: {
        data: [
          {
            id: 'd1',
            cafe_id: 'c1',
            slug: 'hojicha-latte',
            status: 'approved',
            merged_into: null,
          },
        ],
        error: null,
      },
      cafes: {
        data: [
          { id: 'c1', slug: 'kurasu', status: 'approved', merged_into: null },
          { id: 'c2', slug: 'kopi', status: 'approved', merged_into: null },
        ],
        error: null,
      },
    });
    const list = await listNotifications(client);
    expect(list.map(notificationHref)).toEqual(['/cafes/kurasu/hojicha-latte', '/cafes/kopi']);
  });

  it('links only to pages that exist, keeping the rejection reason', async () => {
    const notice = (id: number, target: { cafe_id?: string; drink_id?: string }) => ({
      id,
      kind: target.cafe_id ? 'cafe_reviewed' : 'drink_reviewed',
      actor_id: null,
      review_id: null,
      product_id: null,
      drink_id: null,
      cafe_id: null,
      body: 'Kopi was not added: Closed down',
      read_at: null,
      created_at: '2026-10-04T00:00:00Z',
      ...target,
    });
    const drinkRow = (id: string, cafe_id: string, status: string, merged_into?: string) => ({
      id,
      cafe_id,
      slug: id,
      status,
      merged_into: merged_into ?? null,
    });
    const cafeRow = (id: string, status: string, merged_into?: string) => ({
      id,
      slug: id,
      status,
      merged_into: merged_into ?? null,
    });
    const { client } = createFakeSupabase({
      notifications: {
        data: [
          notice(1, { cafe_id: 'shut' }),
          notice(2, { drink_id: 'at-shut' }),
          notice(3, { drink_id: 'turned-down' }),
          notice(4, { drink_id: 'merged' }),
          notice(5, { cafe_id: 'folded' }),
          notice(6, { cafe_id: 'waiting' }),
        ],
        error: null,
      },
      public_profiles: { data: [], error: null },
      drinks: {
        data: [
          drinkRow('at-shut', 'shut', 'rejected'),
          drinkRow('turned-down', 'open', 'rejected'),
          drinkRow('merged', 'open', 'rejected', 'keeper'),
        ],
        error: null,
      },
      cafes: {
        data: [
          cafeRow('shut', 'rejected'),
          cafeRow('open', 'approved'),
          cafeRow('folded', 'rejected', 'open'),
          cafeRow('waiting', 'pending'),
        ],
        error: null,
      },
    });
    const list = await listNotifications(client);
    expect(list.map(notificationHref)).toEqual([
      null,
      null,
      '/cafes/open',
      '/cafes/open/merged',
      '/cafes/folded',
      '/cafes/waiting',
    ]);
    expect(describeNotification(list[0])).toBe('Kopi was not added: Closed down');
  });
});
