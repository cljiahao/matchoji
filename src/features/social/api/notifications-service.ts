import type { SupabaseClient } from '@supabase/supabase-js';

import { drinkHref } from '@/features/reviews';
import type { Database, NotificationKind } from '@/integrations/supabase/database.types';
import { isMissingTable } from '@/integrations/supabase/missing-table';
import { selectIn } from '@/integrations/supabase/select-in';
import { MARKETPLACE_ENABLED } from '@/lib/constants/env';

type Client = SupabaseClient<Database>;

export interface Notification {
  id: number;
  kind: NotificationKind;
  actorId: string | null;
  actorName: string | null;
  reviewId: string | null;
  productId: string | null;
  // Where the drink or café the notification concerns lives, resolved from its slugs.
  drinkPath: string | null;
  cafePath: string | null;
  body: string | null;
  read: boolean;
  createdAt: string;
}

const LATEST = 20;

interface CafeTarget {
  id: string;
  slug: string;
  status: string;
  merged_into: string | null;
}

interface Targets {
  drinkPaths: Map<string, string>;
  cafePaths: Map<string, string>;
}

// A rejected café has no page unless it was merged, when its address forwards to the survivor.
const hasPage = (cafe: CafeTarget) => cafe.status !== 'rejected' || cafe.merged_into !== null;

// Where each drink or café notification can lead. A rejected drink has no page of its own, so it
// leads to its café; anything with no page at all gets no link.
async function loadTargets(
  supabase: Client,
  drinkIds: string[],
  cafeIds: string[]
): Promise<Targets> {
  const none: Targets = { drinkPaths: new Map(), cafePaths: new Map() };
  const drinks = await selectIn([...new Set(drinkIds)], (batch) =>
    supabase.from('drinks').select('id, cafe_id, slug, status, merged_into').in('id', batch)
  );
  if (drinks.error) {
    if (isMissingTable(drinks.error)) return none;
    throw drinks.error;
  }
  const cafes = await selectIn(
    [...new Set([...cafeIds, ...drinks.data.map((d) => d.cafe_id)])],
    (batch) => supabase.from('cafes').select('id, slug, status, merged_into').in('id', batch)
  );
  if (cafes.error) {
    if (isMissingTable(cafes.error)) return none;
    throw cafes.error;
  }
  const open = new Map(cafes.data.filter(hasPage).map((c) => [c.id, c.slug]));
  const cafePaths = new Map([...open].map(([id, slug]) => [id, `/cafes/${slug}`]));
  const drinkPaths = new Map(
    drinks.data.flatMap((d) => {
      const slug = open.get(d.cafe_id);
      if (!slug) return [];
      const gone = d.status === 'rejected' && d.merged_into === null;
      return [[d.id, gone ? `/cafes/${slug}` : drinkHref(slug, d.slug)] as const];
    })
  );
  return { drinkPaths, cafePaths };
}

// The reader's latest notifications (RLS returns only theirs), with who did what.
export async function listNotifications(supabase: Client): Promise<Notification[]> {
  const { data, error } = await supabase
    .from('notifications')
    .select(
      'id, kind, actor_id, review_id, product_id, drink_id, cafe_id, body, read_at, created_at'
    )
    .order('created_at', { ascending: false })
    .limit(LATEST);
  if (error) throw error;
  const { data: names, error: namesError } = await selectIn(
    [...new Set(data.flatMap((n) => (n.actor_id ? [n.actor_id] : [])))],
    (ids) => supabase.from('public_profiles').select('id, display_name').in('id', ids)
  );
  if (namesError) throw namesError;
  const nameById = new Map(names.map((n) => [n.id, n.display_name]));
  const { drinkPaths, cafePaths } = await loadTargets(
    supabase,
    data.flatMap((n) => (n.drink_id ? [n.drink_id] : [])),
    data.flatMap((n) => (n.cafe_id ? [n.cafe_id] : []))
  );
  return data.map((n) => ({
    id: n.id,
    kind: n.kind,
    actorId: n.actor_id,
    actorName: n.actor_id ? (nameById.get(n.actor_id) ?? 'Someone') : null,
    reviewId: n.review_id,
    productId: n.product_id,
    drinkPath: (n.drink_id && drinkPaths.get(n.drink_id)) || null,
    cafePath: (n.cafe_id && cafePaths.get(n.cafe_id)) || null,
    body: n.body,
    read: n.read_at !== null,
    createdAt: n.created_at,
  }));
}

export async function markAllRead(supabase: Client, me: string): Promise<void> {
  const { error } = await supabase
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('user_id', me)
    .is('read_at', null);
  if (error) throw error;
}

// One line of copy per notification, naming the actor where there is one.
export function describeNotification(n: Notification): string {
  const who = n.actorName ?? 'Someone';
  switch (n.kind) {
    case 'follow':
      return `${who} started following you.`;
    case 'like':
      return `${who} liked your tasting.`;
    case 'comment':
      return `${who} commented: “${n.body ?? ''}”`;
    // drink_reviewed and cafe_reviewed carry their own sentence from the moderation decision.
    default:
      return n.body ?? '';
  }
}

// Where tapping a notification goes: the actor's profile, or the tea concerned.
export function notificationHref(n: Notification): string | null {
  if (n.kind === 'follow' && n.actorId) return `/u/${n.actorId}`;
  if (n.drinkPath) return n.drinkPath;
  if (n.cafePath) return n.cafePath;
  if (n.productId) return `/products/${n.productId}`;
  // A shop's review outcome leads to /sell, which is hidden while the marketplace is parked.
  if (n.kind === 'shop_reviewed') return MARKETPLACE_ENABLED ? '/sell' : '/account';
  return null;
}
