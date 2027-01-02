import type { SupabaseClient } from '@supabase/supabase-js';
import { cache } from 'react';
import { z } from 'zod';

import { REVIEW_COLUMNS, mapReviewRow, type Review } from '@/features/reviews';
import type { Database, DrinkBase, DrinkStyle } from '@/integrations/supabase/database.types';
import { isMissingTable } from '@/integrations/supabase/missing-table';
import { selectIn } from '@/integrations/supabase/select-in';

import { CITIES, CitySlugSchema, cafeHref, drinkHref } from '../lib';
import { DRINK_BASES, DRINK_STYLES } from '../schemas/drink.schema';
import type {
  Cafe,
  CafeListing,
  CafePageResult,
  CafeSitemapEntry,
  City,
  CitySlug,
  Drink,
  DrinkListing,
  DrinkPageResult,
  LocatedDrinkListing,
  PageMissing,
  PageRedirect,
  ScorePair,
  TasterDrinkReview,
} from '../types';
import { listCafePhotos } from './cafe-photos';

type Client = SupabaseClient<Database>;
type Tables = Database['public']['Tables'];

// Columns are named, never '*': added_by, review_note and reviewed_at are not granted to readers.
export const CAFE_COLUMNS =
  'id, slug, name, city_slug, area, address, lat, lng, instagram_handle, website_url, status, merged_into, updated_at';
export const DRINK_COLUMNS =
  'id, cafe_id, slug, name, base, style, serving, price, currency, photo_url, photo_credit, tea_product_id, status, merged_into, updated_at';
const RATING_COLUMNS =
  'drink_id, taster_count, taster_avg, taster_disclosed_count, community_count, community_avg';
const CAFE_RATING_COLUMNS =
  'cafe_id, drink_count, taster_count, taster_avg, taster_disclosed_count, community_count, community_avg';

// Reads are bounded so one big city or one popular drink cannot make a page pull the whole table.
// The caps sit well above today's catalogue; a page that reaches one shows the first rows, not none.
const CITY_DRINK_LIMIT = 1000;
const DRINK_REVIEW_LIMIT = 100;

export type CafeRow = Pick<
  Tables['cafes']['Row'],
  | 'id'
  | 'slug'
  | 'name'
  | 'city_slug'
  | 'area'
  | 'address'
  | 'lat'
  | 'lng'
  | 'instagram_handle'
  | 'website_url'
  | 'status'
  | 'merged_into'
>;
export type DrinkRow = Pick<
  Tables['drinks']['Row'],
  | 'id'
  | 'cafe_id'
  | 'slug'
  | 'name'
  | 'base'
  | 'style'
  | 'serving'
  | 'price'
  | 'currency'
  | 'photo_url'
  | 'photo_credit'
  | 'tea_product_id'
  | 'status'
  | 'merged_into'
>;
interface RatingRow {
  taster_count: number;
  taster_avg: number | null;
  taster_disclosed_count?: number;
  community_count: number;
  community_avg: number | null;
}

const MISSING: PageMissing = { kind: 'missing' };
const redirect = (to: string): PageRedirect => ({ kind: 'redirect', to });

const NO_SCORES: ScorePair = {
  tasterAvg: null,
  tasterCount: 0,
  tasterDisclosedCount: 0,
  communityAvg: null,
  communityCount: 0,
};

// PostgREST's and Postgres's "no such function" codes, for the drink_reviews rpc.
const MISSING_FUNCTION = new Set(['PGRST202', '42883']);

// Migrations are applied by hand, so a reader of a newer table or function returns nothing until
// it exists; every other error is real.
export function emptyOrThrow<T>(error: { code?: string }, empty: T): T {
  if (isMissingTable(error) || (error.code !== undefined && MISSING_FUNCTION.has(error.code))) {
    return empty;
  }
  throw error;
}

// merged_into has no cycle guard in the schema, and a chain wastes a 308 per hop, so a merge is
// followed to its final survivor, giving up on a loop or a chain longer than this.
const MAX_MERGE_HOPS = 5;

type MergeChain<T> = { status: 'ok'; row: T } | { status: 'loop' } | { status: 'gone' };

async function followMerges<T extends { id: string; merged_into: string | null }>(
  start: T,
  fetchById: (id: string) => Promise<T | null>
): Promise<MergeChain<T>> {
  const seen = new Set([start.id]);
  let row = start;
  for (let hops = 0; hops <= MAX_MERGE_HOPS; hops++) {
    const target = row.merged_into;
    if (!target) return { status: 'ok', row };
    if (seen.has(target)) return { status: 'loop' };
    seen.add(target);
    const next = await fetchById(target);
    if (!next) return { status: 'gone' };
    row = next;
  }
  return { status: 'loop' };
}

// numeric columns can arrive as strings depending on PostgREST settings.
const num = (v: number | string | null): number | null => (v === null ? null : Number(v));

const toScores = (row: RatingRow | null | undefined): ScorePair =>
  row
    ? {
        tasterAvg: num(row.taster_avg),
        tasterCount: Number(row.taster_count),
        tasterDisclosedCount: Number(row.taster_disclosed_count ?? 0),
        communityAvg: num(row.community_avg),
        communityCount: Number(row.community_count),
      }
    : NO_SCORES;

export const toCafe = (r: CafeRow): Cafe => ({
  id: r.id,
  slug: r.slug,
  name: r.name,
  citySlug: r.city_slug,
  area: r.area,
  address: r.address,
  lat: r.lat === null ? null : Number(r.lat),
  lng: r.lng === null ? null : Number(r.lng),
  instagramHandle: r.instagram_handle,
  websiteUrl: r.website_url,
  status: r.status,
});

export const toDrink = (r: DrinkRow): Drink => ({
  id: r.id,
  cafeId: r.cafe_id,
  slug: r.slug,
  name: r.name,
  base: r.base,
  style: r.style,
  serving: r.serving,
  price: num(r.price),
  currency: r.currency,
  photoUrl: r.photo_url,
  photoCredit: r.photo_credit,
  teaProductId: r.tea_product_id,
  status: r.status,
});

const cafeSummary = (cafe: Cafe): DrinkListing['cafe'] => ({
  slug: cafe.slug,
  name: cafe.name,
  area: cafe.area,
  citySlug: cafe.citySlug,
});

export function listCities(): Promise<City[]> {
  return Promise.resolve([...CITIES]);
}

async function ratingsByDrink(
  supabase: Client,
  drinkIds: string[]
): Promise<Map<string, ScorePair>> {
  const { data, error } = await selectIn(drinkIds, (batch) =>
    supabase.from('drink_ratings').select(RATING_COLUMNS).in('drink_id', batch)
  );
  if (error) return emptyOrThrow(error, new Map());
  return new Map(data.map((r) => [r.drink_id, toScores(r)]));
}

async function findCafe(supabase: Client, slug: string): Promise<CafeRow | null> {
  const { data, error } = await supabase
    .from('cafes')
    .select(CAFE_COLUMNS)
    .eq('slug', slug)
    .maybeSingle();
  if (error) return emptyOrThrow(error, null);
  return data;
}

async function cafeById(supabase: Client, id: string): Promise<CafeRow | null> {
  const { data, error } = await supabase
    .from('cafes')
    .select(CAFE_COLUMNS)
    .eq('id', id)
    .maybeSingle();
  if (error) return emptyOrThrow(error, null);
  return data;
}

// The café a merged one finally resolves to, or null when there is none to show: a loop, a
// survivor that cannot be read, or one that was rejected.
async function survivingCafe(supabase: Client, merged: CafeRow): Promise<CafeRow | null> {
  const chain = await followMerges(merged, (id) => cafeById(supabase, id));
  return chain.status === 'ok' && chain.row.status !== 'rejected' ? chain.row : null;
}

async function cafeSlugById(supabase: Client, id: string): Promise<string | null> {
  const { data, error } = await supabase.from('cafes').select('slug').eq('id', id).maybeSingle();
  if (error) return emptyOrThrow(error, null);
  return data?.slug ?? null;
}

async function cafeDrinks(supabase: Client, cafe: Cafe): Promise<DrinkListing[]> {
  const { data, error } = await supabase
    .from('drinks')
    .select(DRINK_COLUMNS)
    .eq('cafe_id', cafe.id)
    .eq('status', 'approved')
    .is('merged_into', null)
    .order('name');
  if (error) return emptyOrThrow(error, []);
  const scores = await ratingsByDrink(
    supabase,
    data.map((d) => d.id)
  );
  return data.map((row) => ({
    ...toDrink(row),
    scores: scores.get(row.id) ?? NO_SCORES,
    cafe: cafeSummary(cafe),
  }));
}

async function cafeScores(supabase: Client, cafeId: string): Promise<ScorePair> {
  const { data, error } = await supabase
    .from('cafe_ratings')
    .select(CAFE_RATING_COLUMNS)
    .eq('cafe_id', cafeId)
    .maybeSingle();
  if (error) return emptyOrThrow(error, NO_SCORES);
  return toScores(data);
}

export async function withCafeScores(supabase: Client, rows: CafeRow[]): Promise<CafeListing[]> {
  const ids = rows.map((c) => c.id);
  const [{ data: ratings, error }, photos] = await Promise.all([
    selectIn(ids, (batch) =>
      supabase.from('cafe_ratings').select(CAFE_RATING_COLUMNS).in('cafe_id', batch)
    ),
    listCafePhotos(supabase, ids),
  ]);
  // Without the cafe_ratings view the cafés still list, just unscored.
  const ratingRows = error ? emptyOrThrow(error, []) : ratings;
  const ratingByCafe = new Map(ratingRows.map((r) => [r.cafe_id, r]));

  return rows.map((row) => {
    const rating = ratingByCafe.get(row.id);
    return {
      ...toCafe(row),
      photo: photos.get(row.id) ?? null,
      drinkCount: Number(rating?.drink_count ?? 0),
      scores: toScores(rating),
    };
  });
}

export interface ListCafesOptions {
  city: string;
  area?: string;
  tasterOnly?: boolean;
}

// Approved, un-merged cafés in a city. Rated-by-tasters first, then the rest alphabetically.
export async function listCafes(
  supabase: Client,
  { city, area, tasterOnly = false }: ListCafesOptions
): Promise<CafeListing[]> {
  let query = supabase
    .from('cafes')
    .select(CAFE_COLUMNS)
    .eq('city_slug', city)
    .eq('status', 'approved')
    .is('merged_into', null);
  if (area) query = query.eq('area', area);
  const { data, error } = await query.order('name');
  if (error) return emptyOrThrow(error, []);

  const cafes = await withCafeScores(supabase, data);
  return cafes
    .filter((c) => !tasterOnly || c.scores.tasterCount > 0)
    .sort(
      (a, b) =>
        Number(b.scores.tasterCount > 0) - Number(a.scores.tasterCount > 0) ||
        (b.scores.tasterAvg ?? 0) - (a.scores.tasterAvg ?? 0) ||
        a.name.localeCompare(b.name)
    );
}

// A merged café forwards to the survivor; a rejected or unknown one is missing.
export async function getCafePage(supabase: Client, slug: string): Promise<CafePageResult> {
  const row = await findCafe(supabase, slug);
  if (!row) return MISSING;
  if (row.merged_into) {
    const survivor = await survivingCafe(supabase, row);
    return survivor ? redirect(cafeHref(survivor.slug)) : MISSING;
  }
  if (row.status === 'rejected') return MISSING;

  const cafe = toCafe(row);
  const [drinks, scores, photos] = await Promise.all([
    cafeDrinks(supabase, cafe),
    cafeScores(supabase, cafe.id),
    listCafePhotos(supabase, [cafe.id]),
  ]);
  return { kind: 'found', cafe, photo: photos.get(cafe.id) ?? null, scores, drinks };
}

async function reviewerNames(
  supabase: Client,
  userIds: (string | null)[]
): Promise<Map<string, string>> {
  // profiles is owner-only (it holds email); public_profiles exposes just the display name.
  const { data, error } = await selectIn(
    userIds.flatMap((id) => (id ? [id] : [])),
    (batch) => supabase.from('public_profiles').select('id, display_name').in('id', batch)
  );
  if (error) return emptyOrThrow(error, new Map<string, string>());
  return new Map(data.map((p) => [p.id, p.display_name]));
}

async function loadDrinkReviews(supabase: Client, drinkId: string): Promise<Review[]> {
  // The function returns newest first, so the cap keeps the latest reviews.
  const { data, error } = await supabase
    .rpc('drink_reviews', { drink: drinkId })
    .limit(DRINK_REVIEW_LIMIT);
  if (error) return emptyOrThrow(error, []);
  const names = await reviewerNames(
    supabase,
    data.map((r) => r.user_id)
  );
  // A private taster's review shows without a name; a deleted account's stays, unnamed too.
  return data.map((r) =>
    mapReviewRow(
      r,
      r.author_private ? 'Private taster' : (r.user_id && names.get(r.user_id)) || 'Former taster'
    )
  );
}

async function loadTeaProduct(
  supabase: Client,
  productId: string | null
): Promise<{ id: string; name: string } | null> {
  if (!productId) return null;
  const { data, error } = await supabase
    .from('products')
    .select('id, name')
    .eq('id', productId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

type DrinkNode = Pick<DrinkRow, 'id' | 'slug' | 'cafe_id' | 'status' | 'merged_into'>;

async function drinkNodeById(supabase: Client, id: string): Promise<DrinkNode | null> {
  const { data, error } = await supabase
    .from('drinks')
    .select('id, slug, cafe_id, status, merged_into')
    .eq('id', id)
    .maybeSingle();
  if (error) return emptyOrThrow(error, null);
  return data;
}

// A merged drink forwards to the drink that finally absorbed it. A loop is missing; if the
// survivor is gone, rejected or in a café that cannot be read, the café page is the nearest page
// that still exists.
async function mergedDrinkRedirect(
  supabase: Client,
  merged: DrinkRow,
  cafeRow: { id: string; slug: string }
): Promise<PageRedirect | PageMissing> {
  const chain = await followMerges<DrinkNode>(merged, (id) => drinkNodeById(supabase, id));
  if (chain.status === 'loop') return MISSING;
  const toCafe = redirect(cafeHref(cafeRow.slug));
  if (chain.status === 'gone' || chain.row.status === 'rejected') return toCafe;
  const { slug, cafe_id } = chain.row;
  const survivorCafe =
    cafe_id === cafeRow.id ? cafeRow.slug : await cafeSlugById(supabase, cafe_id);
  return survivorCafe ? redirect(drinkHref(survivorCafe, slug)) : toCafe;
}

// Every outcome other than "found" is a stable answer for an Instagram link: a merged café or
// drink forwards to its survivor, a rejected drink to its café, and only a link that never named
// a real page is missing.
export async function getDrinkPage(
  supabase: Client,
  cafeSlug: string,
  drinkSlug: string
): Promise<DrinkPageResult> {
  const cafeRow = await findCafe(supabase, cafeSlug);
  if (!cafeRow) return MISSING;
  if (cafeRow.merged_into) {
    const survivor = await survivingCafe(supabase, cafeRow);
    return survivor ? redirect(drinkHref(survivor.slug, drinkSlug)) : MISSING;
  }
  if (cafeRow.status === 'rejected') return MISSING;

  const { data: row, error } = await supabase
    .from('drinks')
    .select(DRINK_COLUMNS)
    .eq('cafe_id', cafeRow.id)
    .eq('slug', drinkSlug)
    .maybeSingle();
  if (error) return emptyOrThrow(error, MISSING);
  if (!row) return MISSING;

  if (row.merged_into) return mergedDrinkRedirect(supabase, row, cafeRow);
  if (row.status === 'rejected') return redirect(cafeHref(cafeRow.slug));

  const [{ data: rating, error: ratingError }, reviews, teaProduct] = await Promise.all([
    supabase.from('drink_ratings').select(RATING_COLUMNS).eq('drink_id', row.id).maybeSingle(),
    loadDrinkReviews(supabase, row.id),
    loadTeaProduct(supabase, row.tea_product_id),
  ]);
  const drinkRating = ratingError ? emptyOrThrow(ratingError, null) : rating;

  const cafe = toCafe(cafeRow);
  return {
    kind: 'found',
    drink: { ...toDrink(row), scores: toScores(drinkRating), cafe: cafeSummary(cafe) },
    cafeLocation: { lat: cafe.lat, lng: cafe.lng, address: cafe.address },
    tasterReviews: reviews.filter((r) => r.byTrustedTaster),
    communityReviews: reviews.filter((r) => !r.byTrustedTaster),
    teaProduct,
  };
}

interface CityDrinkQuery {
  city: string;
  base?: DrinkBase;
  style?: DrinkStyle;
}

interface RankedRead extends CityDrinkQuery {
  excludeId?: string;
  // Only drinks that clear the top-list threshold.
  qualifyingOnly?: boolean;
  from: number;
  to: number;
}

interface RankedDrinks {
  drinks: DrinkListing[];
  // Every drink matching the filter, not just this slice.
  total: number;
}

const NONE: RankedDrinks = { drinks: [], total: 0 };

// Drinks by id with their café and scores, in the order given.
export async function hydrateDrinks(
  supabase: Client,
  ids: string[]
): Promise<LocatedDrinkListing[]> {
  if (ids.length === 0) return [];
  const { data: rows, error } = await selectIn(ids, (batch) =>
    supabase.from('drinks').select(DRINK_COLUMNS).in('id', batch)
  );
  if (error) return emptyOrThrow(error, []);
  const { data: cafes, error: cafesError } = await selectIn(
    [...new Set(rows.map((r) => r.cafe_id))],
    (batch) =>
      supabase
        .from('cafes')
        .select('id, slug, name, area, city_slug, address, lat, lng')
        .in('id', batch)
  );
  if (cafesError) return emptyOrThrow(cafesError, []);
  const scores = await ratingsByDrink(supabase, ids);
  const rowById = new Map(rows.map((r) => [r.id, r]));
  const cafeById = new Map(cafes.map((c) => [c.id, c]));
  return ids.flatMap((id) => {
    const row = rowById.get(id);
    const cafe = row && cafeById.get(row.cafe_id);
    return row && cafe
      ? [
          {
            ...toDrink(row),
            scores: scores.get(id) ?? NO_SCORES,
            cafe: { slug: cafe.slug, name: cafe.name, area: cafe.area, citySlug: cafe.city_slug },
            cafeLocation: {
              address: cafe.address,
              lat: cafe.lat === null ? null : Number(cafe.lat),
              lng: cafe.lng === null ? null : Number(cafe.lng),
            },
          },
        ]
      : [];
  });
}

// A slice of a city's drinks in rank order with the exact total. The ranking and the count both
// come from the drink_ranks view, so the order is the one the top lists promise (taster-reviewed
// first, then score, then review count, never recency) and no cap can drop an arbitrary drink.
async function readRanked(
  supabase: Client,
  { city, base, style, excludeId, qualifyingOnly = false, from, to }: RankedRead
): Promise<RankedDrinks> {
  let query = supabase
    .from('drink_ranks')
    .select('drink_id', { count: 'exact' })
    .eq('city_slug', city);
  if (qualifyingOnly) query = query.eq('qualifies', true);
  if (base) query = query.eq('base', base);
  if (style) query = query.eq('style', style);
  if (excludeId) query = query.neq('drink_id', excludeId);
  const { data, error, count } = await query
    .order('has_taster', { ascending: false })
    .order('rank_score', { ascending: false })
    .order('rank_count', { ascending: false })
    .order('name')
    .order('drink_id')
    .range(from, to);
  if (error) return emptyOrThrow(error, NONE);
  return {
    drinks: await hydrateDrinks(
      supabase,
      data.map((r) => r.drink_id)
    ),
    total: count ?? data.length,
  };
}

// The city's best-ranked qualifying drinks, shared by the taster rail and anything else on a page
// that needs "the city's drinks". The ceiling is a safety limit, not a filter: it is applied after
// ranking, so only the lowest-ranked drinks of a very large city could ever drop. Arguments are
// primitives and the client is the request's own, so React's cache can key on them.
const cityDrinks = cache(
  async (supabase: Client, city: string) =>
    (
      await readRanked(supabase, {
        city,
        qualifyingOnly: true,
        from: 0,
        to: CITY_DRINK_LIMIT - 1,
      })
    ).drinks
);

// Same base and style in the same city; prices are never compared across cities. The query ranks
// before it limits, so these are the best matches, not the first few by id.
export async function listSimilarDrinks(
  supabase: Client,
  drink: Drink,
  city: string,
  limit = 4
): Promise<DrinkListing[]> {
  const read = await readRanked(supabase, {
    city,
    base: drink.base,
    style: drink.style,
    excludeId: drink.id,
    from: 0,
    to: limit - 1,
  });
  return read.drinks;
}

export const DRINKS_PAGE_SIZE = 20;

// The filters come from the URL, so an unknown optional value is ignored rather than refused.
const DrinkFilterSchema = z.object({
  city: CitySlugSchema,
  base: z.enum(DRINK_BASES).optional().catch(undefined),
});
const DrinksPageSchema = DrinkFilterSchema.extend({
  style: z.enum(DRINK_STYLES).optional().catch(undefined),
  area: z.string().min(1).max(80).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
});

// Spelled out because the schema's coercion would type page as unknown and required.
export interface DrinksPageQuery {
  city: CitySlug;
  base?: DrinkBase;
  style?: DrinkStyle;
  area?: string;
  page?: number;
}

export interface RankedDrinkListing extends DrinkListing {
  // Only qualifying drinks get a rank number.
  qualifies: boolean;
}

export interface DrinksPage {
  drinks: RankedDrinkListing[];
  // Every drink matching the filters, not just this page.
  total: number;
  pageCount: number;
  // The page that was read, after an unusable value fell back to 1.
  page: number;
}

// PostgREST's answer to a range that starts past the last row.
const RANGE_PAST_END = 'PGRST103';

// The Drinks page: qualifying drinks first in top-list order, then the rest with priced ones
// ahead, then by name. The view zeroes the score of a drink that does not qualify.
export async function listDrinksPage(
  supabase: Client,
  input: DrinksPageQuery
): Promise<DrinksPage> {
  const { city, base, style, area, page } = DrinksPageSchema.parse(input);
  const filtered = () => {
    let query = supabase
      .from('drink_ranks')
      .select('drink_id, qualifies', { count: 'exact' })
      .eq('city_slug', city);
    if (base) query = query.eq('base', base);
    if (style) query = query.eq('style', style);
    if (area) query = query.eq('area', area);
    return query;
  };
  const start = (page - 1) * DRINKS_PAGE_SIZE;
  let read = await filtered()
    .order('qualifies', { ascending: false })
    .order('has_taster', { ascending: false })
    .order('list_score', { ascending: false })
    .order('list_count', { ascending: false })
    .order('list_priced', { ascending: false })
    .order('name')
    .order('drink_id')
    .range(start, start + DRINKS_PAGE_SIZE - 1);
  const pastEnd = read.error?.code === RANGE_PAST_END;
  // A stale or hand-typed page number still needs the total, so the pager can lead back.
  if (pastEnd) read = await filtered().range(0, 0);
  if (read.error) {
    return emptyOrThrow(read.error, { drinks: [], total: 0, pageCount: 1, page });
  }

  const rows = pastEnd ? [] : read.data;
  const qualifies = new Map(rows.map((r) => [r.drink_id, r.qualifies]));
  const drinks = await hydrateDrinks(
    supabase,
    rows.map((r) => r.drink_id)
  );
  const total = read.count ?? rows.length;
  return {
    drinks: drinks.map((d) => ({ ...d, qualifies: qualifies.get(d.id) ?? false })),
    total,
    pageCount: Math.max(1, Math.ceil(total / DRINKS_PAGE_SIZE)),
    page,
  };
}

// How many drinks one base of one city has, for a figure that needs no rows.
export async function countDrinks(
  supabase: Client,
  input: { city: CitySlug; base: DrinkBase }
): Promise<number> {
  const { city, base } = DrinkFilterSchema.required().parse(input);
  const { count, error } = await supabase
    .from('drink_ranks')
    .select('drink_id', { count: 'exact', head: true })
    .eq('city_slug', city)
    .eq('base', base);
  if (error) return emptyOrThrow(error, 0);
  return count ?? 0;
}

export const HOME_LIST_SIZE = 4;
// Bounds the reading when one café fills page after page; 100 drinks is far past today's menus.
const HOME_LIST_MAX_PAGES = 5;

// The latte list home shows: the Drinks page's order, but only one unranked drink per café, so
// one long menu cannot fill the list. Ranked drinks earned their place and are never dropped.
export async function listHomeLattes(
  supabase: Client,
  { city, base }: { city: CitySlug; base: DrinkBase }
): Promise<RankedDrinkListing[]> {
  const picked: RankedDrinkListing[] = [];
  const cafesShownUnranked = new Set<string>();
  for (let page = 1; page <= HOME_LIST_MAX_PAGES; page++) {
    const read = await listDrinksPage(supabase, { city, base, style: 'latte', page });
    for (const drink of read.drinks) {
      if (!drink.qualifies) {
        if (cafesShownUnranked.has(drink.cafeId)) continue;
        cafesShownUnranked.add(drink.cafeId);
      }
      picked.push(drink);
      if (picked.length === HOME_LIST_SIZE) return picked;
    }
    if (page >= read.pageCount) break;
  }
  return picked;
}

export interface DrinkFilterOptions {
  styles: DrinkStyle[];
  areas: string[];
}

// The styles and areas that have at least one drink, so the Drinks page offers no empty choice.
export async function listDrinkFilterOptions(
  supabase: Client,
  input: z.input<typeof DrinkFilterSchema>
): Promise<DrinkFilterOptions> {
  const { city, base } = DrinkFilterSchema.parse(input);
  const rows = await readAllPages((from, to) => {
    let query = supabase.from('drink_ranks').select('style, area').eq('city_slug', city);
    if (base) query = query.eq('base', base);
    return query.order('drink_id').range(from, to);
  });
  const styles = new Set(rows.map((r) => r.style));
  const areas = new Set(rows.flatMap((r) => (r.area ? [r.area] : [])));
  return {
    styles: DRINK_STYLES.filter((s) => styles.has(s)),
    areas: [...areas].sort((a, b) => a.localeCompare(b)),
  };
}

// Latest means latest tasted: an old post entered today is not news. The later entry wins a tie.
export async function latestTasterReviews(
  supabase: Client,
  drinks: DrinkListing[],
  limit = 6
): Promise<TasterDrinkReview[]> {
  const drinkById = new Map(drinks.map((d) => [d.id, d]));
  // latest_reviews is already one row per person and drink, so a re-log cannot pad the rail. Each
  // batch needs only its own first `limit` rows, in the final order, to make the overall `limit`.
  const { data, error } = await selectIn([...drinkById.keys()], (batch) =>
    supabase
      .from('latest_reviews')
      .select(REVIEW_COLUMNS)
      .in('drink_id', batch)
      .eq('by_trusted_taster', true)
      .order('tasted_on', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(limit)
  );
  if (error) return emptyOrThrow(error, []);

  const newest = data
    .filter((r) => r.drink_id !== null && drinkById.has(r.drink_id))
    .sort(
      (a, b) => b.tasted_on.localeCompare(a.tasted_on) || b.created_at.localeCompare(a.created_at)
    )
    .slice(0, limit);

  const names = await reviewerNames(
    supabase,
    newest.map((r) => r.user_id)
  );
  return newest.flatMap((r) => {
    const drink = r.drink_id ? drinkById.get(r.drink_id) : undefined;
    if (!drink) return [];
    const name = r.user_id ? names.get(r.user_id) : undefined;
    // A taster missing from public_profiles is private or gone: no name, and no profile link.
    return [
      {
        drink,
        review: { ...mapReviewRow(r, name ?? 'Former taster'), authorId: name ? r.user_id : null },
      },
    ];
  });
}

export async function listLatestTasterDrinkReviews(
  supabase: Client,
  { city, limit }: { city: string; limit?: number }
): Promise<TasterDrinkReview[]> {
  return latestTasterReviews(supabase, await cityDrinks(supabase, city), limit);
}

// PostgREST caps a response at 1000 rows by default, so a larger table is read page by page.
const SITEMAP_PAGE_SIZE = 1000;

async function readAllPages<T>(
  fetchPage: (
    from: number,
    to: number
  ) => PromiseLike<{ data: T[] | null; error: { code?: string } | null }>
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += SITEMAP_PAGE_SIZE) {
    const { data, error } = await fetchPage(from, from + SITEMAP_PAGE_SIZE - 1);
    if (error) return emptyOrThrow(error, []);
    const page = data ?? [];
    rows.push(...page);
    if (page.length < SITEMAP_PAGE_SIZE) return rows;
  }
}

// Approved cafés and drinks for the sitemap. Merged ones are left out: they redirect.
export async function listCafeSitemapEntries(supabase: Client): Promise<CafeSitemapEntry[]> {
  const cafes = await readAllPages((from, to) =>
    supabase
      .from('cafes')
      .select('id, slug, updated_at')
      .eq('status', 'approved')
      .is('merged_into', null)
      .order('slug')
      .range(from, to)
  );
  // Ordered by café then slug: drink slugs are only unique within a café, so slug alone would
  // let rows swap pages between reads.
  const drinks = await readAllPages((from, to) =>
    supabase
      .from('drinks')
      .select('cafe_id, slug, updated_at')
      .eq('status', 'approved')
      .is('merged_into', null)
      .order('cafe_id')
      .order('slug')
      .range(from, to)
  );

  const drinksByCafe = new Map<string, typeof drinks>();
  for (const drink of drinks) {
    const list = drinksByCafe.get(drink.cafe_id);
    if (list) list.push(drink);
    else drinksByCafe.set(drink.cafe_id, [drink]);
  }
  return cafes.flatMap((cafe) => [
    { path: cafeHref(cafe.slug), lastModified: cafe.updated_at },
    ...(drinksByCafe.get(cafe.id) ?? []).map((d) => ({
      path: drinkHref(cafe.slug, d.slug),
      lastModified: d.updated_at,
    })),
  ]);
}
