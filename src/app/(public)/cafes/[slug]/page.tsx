import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { cache } from 'react';

import { TeaMap } from '@/components/widgets/tea-map';
import {
  CafePhotoFigure,
  DrinkRow,
  LogHere,
  LogHereButton,
  PendingNotice,
  ScorePair,
  SlugSchema,
  VerdictCard,
  cityBySlug,
  directionsHref,
  getCafePage,
  isMyCafe,
  latestTasterReviews,
} from '@/features/cafes';
import { cafeJsonLd, cafeMetadata, serializeJsonLd } from '@/features/share';
import { createClient } from '@/integrations/supabase/server';
import { PAGE_ROUTES } from '@/lib/constants/routes';

interface CafePageProps {
  params: Promise<{ slug: string }>;
}

// One read per request, shared by the page and its metadata.
const loadCafe = cache(async (slug: string) => getCafePage(await createClient(), slug));

export async function generateMetadata({ params }: CafePageProps): Promise<Metadata> {
  const { slug } = await params;
  const page = SlugSchema.safeParse(slug).success ? await loadCafe(slug) : null;
  if (page?.kind !== 'found') return { title: 'Café not found' };
  const { cafe, scores, drinks } = page;
  return cafeMetadata({
    slug: cafe.slug,
    name: cafe.name,
    area: cafe.area,
    cityName: cityBySlug(cafe.citySlug)?.name ?? '',
    drinkCount: drinks.length,
    status: cafe.status,
    tasterAvg: scores.tasterAvg,
    tasterCount: scores.tasterCount,
  });
}

export default async function CafePage({ params }: CafePageProps) {
  const { slug } = await params;
  if (!SlugSchema.safeParse(slug).success) notFound();

  const page = await loadCafe(slug);
  if (page.kind === 'missing') notFound();
  // A merged café forwards to the one that absorbed it, so a link posted to Instagram still lands.
  if (page.kind === 'redirect') permanentRedirect(page.to);

  const { cafe, photo, scores, drinks } = page;
  const cityName = cityBySlug(cafe.citySlug)?.name ?? '';
  const tasterReviews = await latestTasterReviews(await createClient(), drinks);
  const listed = cafe.status === 'approved';
  const mine = !listed && (await isMyCafe(await createClient(), cafe.id));
  // A pending café takes drinks only from whoever added it.
  const canLog = listed || mine;
  const directions = directionsHref({ ...cafe, cityName });
  const [verdict, ...moreVerdicts] = tasterReviews;
  const isScored = ({ scores: s }: (typeof drinks)[number]) => s.tasterCount + s.communityCount > 0;
  // A stable sort keeps the name order inside each group.
  const otherDrinks = drinks
    .filter((drink) => drink.id !== verdict?.drink.id)
    .sort((a, b) => Number(isScored(b)) - Number(isScored(a)));
  // A review counts as a rating even before the score views catch up.
  const scored = scores.tasterCount > 0 || scores.communityCount > 0;

  const heading = (
    <>
      <p className="text-muted-foreground text-sm font-medium">
        <Link href={`/cafes?city=${cafe.citySlug}`} className="underline-offset-4 hover:underline">
          Cafés
        </Link>
        {cityName && ` · ${cityName}`}
      </p>
      <h1 className="mt-1 text-4xl font-bold tracking-tight text-balance wrap-anywhere sm:text-5xl">
        {cafe.name}
      </h1>
      <p className="text-muted-foreground mt-2">
        {[cafe.area, cafe.address].filter(Boolean).join(' · ')}
      </p>
      <p className="mt-1 flex flex-wrap gap-x-5 text-sm font-medium">
        <a
          href={directions}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center underline underline-offset-4"
        >
          Directions
        </a>
        {cafe.instagramHandle && (
          <a
            href={`https://www.instagram.com/${cafe.instagramHandle}/`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center underline underline-offset-4"
          >
            @{cafe.instagramHandle}
          </a>
        )}
        {cafe.websiteUrl && (
          <a
            href={cafe.websiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center underline underline-offset-4"
          >
            Website
          </a>
        )}
      </p>
    </>
  );

  return (
    <LogHere cafe={{ id: cafe.id, slug: cafe.slug, name: cafe.name, status: cafe.status }}>
      {listed && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeJsonLd(
              cafeJsonLd({
                slug: cafe.slug,
                name: cafe.name,
                address: cafe.address,
                lat: cafe.lat,
                lng: cafe.lng,
                instagramHandle: cafe.instagramHandle,
                websiteUrl: cafe.websiteUrl,
                tasterAvg: scores.tasterAvg,
                tasterCount: scores.tasterCount,
                photoUrl: photo?.url ?? drinks.find((d) => d.photoUrl)?.photoUrl ?? null,
                menu: drinks.map((d) => ({
                  name: d.name,
                  slug: d.slug,
                  price: d.price,
                  currency: d.currency,
                })),
              })
            ),
          }}
        />
      )}
      <div className="max-w-site mx-auto w-full px-6 py-10 sm:py-14">
        {photo ? (
          <div className="md:flex md:items-start md:justify-between md:gap-8">
            <div className="min-w-0">{heading}</div>
            <CafePhotoFigure photo={photo} name={cafe.name} />
          </div>
        ) : (
          heading
        )}
        {!listed && (
          <div className="mt-6">
            <PendingNotice kind="café" mine={mine} />
          </div>
        )}
        {listed && scored && <ScorePair scores={scores} className="mt-6" />}
        {listed && !scored && !verdict && (
          <p className="text-muted-foreground mt-6 text-sm">No ratings here yet.</p>
        )}

        {verdict && (
          <section aria-labelledby="cafe-verdict" className="mt-8 max-w-xl">
            <div className="flex flex-wrap items-center justify-between gap-x-4">
              <h2 id="cafe-verdict" className="text-2xl font-bold tracking-tight">
                Latest verdict
              </h2>
              <Link
                href={PAGE_ROUTES.TASTERS}
                className="inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4"
              >
                Trusted tasters
              </Link>
            </div>
            <div className="mt-4">
              <VerdictCard entry={verdict} showCafe={false} />
            </div>
          </section>
        )}
        {canLog && (
          <div className="mt-6">
            <LogHereButton />
          </div>
        )}

        {(drinks.length === 0 || otherDrinks.length > 0) && (
          <section aria-labelledby="cafe-drinks" className="mt-10">
            <h2 id="cafe-drinks" className="text-2xl font-bold tracking-tight">
              {verdict ? 'More drinks here' : 'Drinks'}
            </h2>
            {drinks.length > 0 ? (
              <ul className="mt-4 grid gap-4 sm:grid-cols-2">
                {otherDrinks.map((drink) => (
                  <li key={drink.id} className="min-w-0 wrap-anywhere">
                    <DrinkRow drink={drink} />
                  </li>
                ))}
              </ul>
            ) : (
              <div className="bg-muted mt-4 space-y-4 rounded-3xl px-6 py-12 text-center">
                <p className="text-muted-foreground">No drinks listed here yet.</p>
                {canLog && <LogHereButton />}
              </div>
            )}
          </section>
        )}

        {moreVerdicts.length > 0 && (
          <section aria-labelledby="cafe-verdicts" className="mt-10">
            <h2 id="cafe-verdicts" className="text-2xl font-bold tracking-tight">
              More verdicts
            </h2>
            <ul className="mt-4 grid items-start gap-4 sm:grid-cols-2">
              {moreVerdicts.map((entry) => (
                <li key={entry.review.id} className="min-w-0">
                  <VerdictCard entry={entry} showCafe={false} />
                </li>
              ))}
            </ul>
          </section>
        )}

        {cafe.lat !== null && cafe.lng !== null && (
          <TeaMap
            label={`Map of ${cafe.name}`}
            pins={[
              {
                id: cafe.id,
                lat: cafe.lat,
                lng: cafe.lng,
                name: cafe.name,
                tone: 'neutral',
                description: cafe.address ?? undefined,
              },
            ]}
            className="mt-10 h-56 sm:h-72"
          />
        )}
      </div>
    </LogHere>
  );
}
