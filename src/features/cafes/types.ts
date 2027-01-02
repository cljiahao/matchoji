import type { Review } from '@/features/reviews';
import type {
  CafeStatus,
  CityCountry,
  DrinkBase,
  DrinkCurrency,
  DrinkServing,
  DrinkStatus,
  DrinkStyle,
} from '@/integrations/supabase/database.types';

export type CitySlug = 'singapore' | 'johor-bahru';

export interface City {
  slug: CitySlug;
  name: string;
  country: CityCountry;
  currency: DrinkCurrency;
}

// Taster and community scores are separate on purpose and are never blended into one number.
// A disclosed review (gifted, paid or invited) still counts; the count is shown beside the score.
export interface ScorePair {
  tasterAvg: number | null;
  tasterCount: number;
  tasterDisclosedCount: number;
  communityAvg: number | null;
  communityCount: number;
}

export interface Cafe {
  id: string;
  slug: string;
  name: string;
  citySlug: string;
  area: string | null;
  address: string | null;
  lat: number | null;
  lng: number | null;
  instagramHandle: string | null;
  websiteUrl: string | null;
  status: CafeStatus;
}

export interface CafePhoto {
  url: string;
  credit: string;
}

export interface CafeListing extends Cafe {
  // Absent or null when the café has no photo.
  photo?: CafePhoto | null;
  drinkCount: number;
  scores: ScorePair;
}

export interface Drink {
  id: string;
  cafeId: string;
  slug: string;
  name: string;
  base: DrinkBase;
  style: DrinkStyle;
  serving: DrinkServing;
  price: number | null;
  currency: DrinkCurrency;
  photoUrl: string | null;
  photoCredit: string | null;
  teaProductId: string | null;
  status: DrinkStatus;
}

export interface DrinkListing extends Drink {
  scores: ScorePair;
  cafe: { slug: string; name: string; area: string | null; citySlug: string };
}

// A listed drink with where its café is, for directions.
export interface LocatedDrinkListing extends DrinkListing {
  cafeLocation: Pick<Cafe, 'lat' | 'lng' | 'address'>;
}

// What the log flow needs to know about a café or drink chosen before it opened. A café known
// only through one of its drinks has no status.
export type FlowCafe = Pick<Cafe, 'id' | 'slug' | 'name'> & { status?: CafeStatus };
export type FlowDrink = Pick<
  DrinkListing,
  'id' | 'cafeId' | 'slug' | 'name' | 'base' | 'status' | 'cafe'
>;

// A merged or rejected page forwards instead of failing, so a link posted to Instagram never 404s.
export interface PageRedirect {
  kind: 'redirect';
  to: string;
}
export interface PageMissing {
  kind: 'missing';
}

export type CafePageResult =
  | {
      kind: 'found';
      cafe: Cafe;
      photo: CafePhoto | null;
      scores: ScorePair;
      drinks: DrinkListing[];
    }
  | PageRedirect
  | PageMissing;

export type DrinkPageResult =
  | {
      kind: 'found';
      drink: DrinkListing;
      // For directions; only this page needs them, so listings stay without.
      cafeLocation: Pick<Cafe, 'lat' | 'lng' | 'address'>;
      tasterReviews: Review[];
      communityReviews: Review[];
      teaProduct: { id: string; name: string } | null;
    }
  | PageRedirect
  | PageMissing;

export interface TasterDrinkReview {
  review: Review;
  drink: DrinkListing;
}

export interface CafeSitemapEntry {
  path: string;
  lastModified?: string;
}
