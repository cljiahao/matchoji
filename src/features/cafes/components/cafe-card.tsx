import Link from 'next/link';

import { cityBySlug } from '../lib/city';
import { cafeHref } from '../lib/hrefs';
import type { CafeListing } from '../types';
import { CafeThumbnail } from './cafe-photo';
import { ScorePair } from './score-pair';

interface CafeCardProps {
  cafe: CafeListing;
  // Set on lists that span cities, such as search results.
  showCity?: boolean;
}

export function CafeCard({ cafe, showCity = false }: CafeCardProps) {
  const heading = (
    <>
      <h3 className="text-lg font-bold tracking-tight">{cafe.name}</h3>
      <p className="text-muted-foreground mt-0.5 text-sm">
        {[
          cafe.area,
          showCity && cityBySlug(cafe.citySlug)?.name,
          `${cafe.drinkCount} ${cafe.drinkCount === 1 ? 'drink' : 'drinks'}`,
        ]
          .filter(Boolean)
          .join(' · ')}
      </p>
    </>
  );

  return (
    <Link
      href={cafeHref(cafe.slug)}
      className="border-border hover:bg-muted/60 focus-visible:ring-ring block rounded-2xl border p-5 transition-colors focus-visible:ring-2 focus-visible:outline-none"
    >
      {cafe.photo ? (
        // Beside the square the two scores only fit on a wide card, so until then they run
        // underneath it.
        <div className="grid grid-cols-[minmax(0,1fr)_auto] content-start gap-x-4">
          <div className="wrap-anywhere">{heading}</div>
          <div className="lg:row-span-2">
            <CafeThumbnail url={cafe.photo.url} />
          </div>
          <ScorePair scores={cafe.scores} compact className="col-span-2 mt-3 lg:col-span-1" />
        </div>
      ) : (
        <>
          {heading}
          <ScorePair scores={cafe.scores} compact className="mt-3" />
        </>
      )}
    </Link>
  );
}
