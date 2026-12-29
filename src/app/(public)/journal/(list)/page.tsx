import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';

import { Button } from '@/components/ui/button';
import { LogDialog } from '@/components/widgets/log-dialog';
import { SignInButton } from '@/features/auth';
import {
  JournalStatsStrip,
  JournalTimeline,
  MyDrinksTabs,
  SavedDrinkList,
  WishlistList,
  YearLinks,
  computeJournalStats,
  drinkEntries,
  listMyReviews,
  listSavedDrinks,
  listWishlist,
  parseMyDrinksTab,
  qualifyingYears,
  teaEntries,
} from '@/features/journal';
import { YourTaste, buildTasteProfile } from '@/features/taste';
import { createClient } from '@/integrations/supabase/server';
import { PAGE_ROUTES } from '@/lib/constants/routes';

export const metadata: Metadata = { title: 'My drinks' };

type Client = Awaited<ReturnType<typeof createClient>>;

const PAGE = 'max-w-site mx-auto w-full px-6 py-10 sm:py-14';
const TITLE = 'text-3xl font-bold tracking-tight sm:text-4xl';

function Empty({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <div className="bg-muted flex-center flex-col gap-4 rounded-3xl px-6 py-10 text-center sm:py-16">
      <p className="text-muted-foreground max-w-sm">{text}</p>
      {children}
    </div>
  );
}

async function wantToTry(supabase: Client, userId: string) {
  // Stamped before the read: a change made while it runs must not be taken for older.
  const listedAt = Date.now();
  const drinks = await listSavedDrinks(supabase, userId);
  if (drinks.length === 0) {
    return (
      <Empty text="Nothing saved yet. Press “Want to try” on a drink to keep it here.">
        <Link
          href={PAGE_ROUTES.CAFES}
          className="text-brand inline-flex min-h-11 items-center font-semibold hover:underline"
        >
          Browse cafés
        </Link>
      </Empty>
    );
  }
  return (
    <>
      <h2 className="sr-only">Saved drinks</h2>
      <SavedDrinkList drinks={drinks} listedAt={listedAt} />
    </>
  );
}

async function rated(supabase: Client, userId: string) {
  const ratings = drinkEntries(await listMyReviews(supabase, userId));
  if (ratings.length === 0) {
    return (
      <Empty text="No drinks rated yet.">
        <LogDialog />
      </Empty>
    );
  }
  return <JournalTimeline entries={ratings} />;
}

async function teas(supabase: Client, userId: string) {
  const [entries, wishlist] = await Promise.all([
    listMyReviews(supabase, userId),
    listWishlist(supabase, userId),
  ]);
  const tastings = teaEntries(entries);

  return (
    <>
      {tastings.length === 0 ? (
        <Empty text="No tea tastings yet. They bring your stats, your taste profile and, with three in a year, a year in tea.">
          <LogDialog
            initial={{ kind: 'tea' }}
            trigger={<Button className="min-h-11">Rate a tea</Button>}
          />
        </Empty>
      ) : (
        <>
          <JournalStatsStrip stats={computeJournalStats(tastings)} />
          <div className="mt-4">
            <YearLinks years={qualifyingYears(tastings)} />
          </div>
          <div className="mt-10">
            <YourTaste profile={buildTasteProfile(tastings)} />
          </div>
        </>
      )}

      <div
        className={
          tastings.length > 0 ? 'mt-10 grid gap-12 lg:grid-cols-[minmax(0,1fr)_22rem]' : 'mt-10'
        }
      >
        {tastings.length > 0 && <JournalTimeline entries={tastings} />}
        <section aria-labelledby="saved-teas" className="lg:self-start">
          <h2 id="saved-teas" className="text-xl font-bold tracking-tight">
            Saved teas
          </h2>
          <div className="mt-3">
            <WishlistList products={wishlist} />
          </div>
        </section>
      </div>
    </>
  );
}

const PANELS = { 'want-to-try': wantToTry, rated, teas };

interface JournalPageProps {
  searchParams: Promise<{ tab?: string | string[] }>;
}

export default async function JournalPage({ searchParams }: JournalPageProps) {
  // The page is per user, so it must render per request. Without this it reads no request data
  // before creating the client, Next may prerender it at build time, and a build without
  // Supabase env vars (CI, Vercel Preview) fails in supabaseEnv().
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <div className={PAGE}>
        <h1 className={TITLE}>My drinks</h1>
        <p className="text-muted-foreground mt-2">
          Sign in to see the drinks you want to try, the ones you have rated and your teas.
        </p>
        {/* The sign-in prompt returns to the current address, so the tab survives. */}
        <div className="mt-6">
          <SignInButton />
        </div>
      </div>
    );
  }

  const tab = parseMyDrinksTab((await searchParams).tab);

  return (
    <div className={PAGE}>
      <h1 className={TITLE}>My drinks</h1>
      <MyDrinksTabs current={tab} />
      <div className="mt-8">{await PANELS[tab](supabase, user.id)}</div>
    </div>
  );
}
