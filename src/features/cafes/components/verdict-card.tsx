import { Star } from 'lucide-react';
import Link from 'next/link';

import { CATEGORY_STYLES } from '@/features/products';
import { DisclosureBadge, InstagramPostLink } from '@/features/reviews';
import { cn } from '@/lib/utils';

import { cafeHref, drinkHref } from '../lib/hrefs';
import type { TasterDrinkReview } from '../types';

interface VerdictCardProps {
  entry: TasterDrinkReview;
  // Off on the café's own page.
  showCafe?: boolean;
}

// Tasting dates are calendar days, so they are formatted in UTC to keep the day as stored.
const DAY = new Intl.DateTimeFormat('en', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

const LINK = 'inline-flex min-h-11 items-center underline-offset-4 hover:underline md:min-h-0';

// One trusted taster's review of one drink, short enough to lead a page.
export function VerdictCard({ entry: { review, drink }, showCafe = true }: VerdictCardProps) {
  return (
    <article className="border-border rounded-2xl border p-5 wrap-anywhere">
      {review.photoUrl && (
        // Remote hosts are not configured for next/image, so this stays a plain img.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={review.photoUrl}
          alt={`Photo of ${drink.name}`}
          loading="lazy"
          decoding="async"
          className="mb-4 aspect-4/3 max-h-72 w-full rounded-2xl object-cover"
        />
      )}
      <h3 className="text-lg font-bold tracking-tight">
        <Link href={drinkHref(drink.cafe.slug, drink.slug)} className={LINK}>
          {drink.name}
        </Link>
      </h3>
      {showCafe && (
        <p className="text-muted-foreground text-sm">
          <Link href={cafeHref(drink.cafe.slug)} className={LINK}>
            {drink.cafe.name}
          </Link>
        </p>
      )}
      <p className="mt-2 flex flex-wrap items-center gap-2">
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-bold tabular-nums',
            CATEGORY_STYLES[drink.base].tint
          )}
        >
          <Star
            aria-hidden="true"
            className={cn('h-3.5 w-3.5', CATEGORY_STYLES[drink.base].star)}
          />
          {review.stars.toFixed(1)}
          <span className="sr-only"> out of 5 stars</span>
        </span>
        <DisclosureBadge disclosure={review.disclosure} />
      </p>
      {review.notes && (
        <p className="mt-3 line-clamp-3 max-w-prose whitespace-pre-line">{review.notes}</p>
      )}
      {review.instagramUrl && (
        <div className="mt-1 [&_a]:min-h-11 md:[&_a]:min-h-0">
          <InstagramPostLink url={review.instagramUrl} />
        </div>
      )}
      <footer className="border-border mt-3 flex flex-wrap items-center gap-x-2 border-t pt-3 text-sm">
        {review.authorId ? (
          <Link href={`/u/${review.authorId}`} className={cn(LINK, 'font-semibold')}>
            {review.reviewerName}
          </Link>
        ) : (
          <span className="font-semibold">{review.reviewerName}</span>
        )}
        <span className="text-muted-foreground">Trusted taster</span>
        <time dateTime={review.tastedOn} className="text-muted-foreground">
          {DAY.format(new Date(`${review.tastedOn}T00:00:00Z`))}
        </time>
      </footer>
    </article>
  );
}
