'use client';

import { BookOpen, LogOut, Settings, ShieldCheck, Store, UserRound } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { createClient } from '@/integrations/supabase/client';
import { MARKETPLACE_ENABLED } from '@/lib/constants/env';
import { PAGE_ROUTES } from '@/lib/constants/routes';

import { useSession } from '../hooks/use-session';

// How many suggestions wait. Null for anyone who is not an admin, so they learn nothing; a count
// that fails for an admin leaves the number off. Read here rather than through the admin feature:
// its barrel imports cafés, which import auth, and that cycle breaks module constants.
async function loadAdminMenu(): Promise<{ pending: number | null } | null> {
  let supabase: ReturnType<typeof createClient>;
  try {
    supabase = createClient();
    const { data, error } = await supabase.rpc('is_admin');
    if (error || data !== true) return null;
  } catch {
    return null;
  }
  try {
    const counts = await Promise.all(
      (['admin_cafes', 'admin_drinks'] as const).map((view) =>
        supabase.from(view).select('id', { count: 'exact', head: true }).eq('status', 'pending')
      )
    );
    if (counts.some((c) => c.error || typeof c.count !== 'number')) return { pending: null };
    return { pending: counts.reduce((total, c) => total + (c.count ?? 0), 0) };
  } catch {
    return { pending: null };
  }
}

// The menu's content mounts on each opening, so the count is read fresh and only then. Nothing
// shows until the database says this person is an admin.
function AdminMenuItem() {
  const [menu, setMenu] = useState<Awaited<ReturnType<typeof loadAdminMenu>>>(null);
  useEffect(() => {
    let live = true;
    async function load() {
      const result = await loadAdminMenu();
      if (live) setMenu(result);
    }
    void load();
    return () => {
      live = false;
    };
  }, []);

  if (!menu) return null;
  return (
    <DropdownMenuItem asChild className="min-h-11">
      <Link href={PAGE_ROUTES.ADMIN}>
        <ShieldCheck />
        Admin
        {Boolean(menu.pending) && (
          <span className="bg-primary text-primary-foreground ml-auto rounded-full px-1.5 text-xs tabular-nums">
            <span aria-hidden="true">{menu.pending}</span>
            <span className="sr-only">, {menu.pending} waiting</span>
          </span>
        )}
      </Link>
    </DropdownMenuItem>
  );
}

export function UserMenu() {
  const { session } = useSession();
  const router = useRouter();

  if (!session) return null;

  const email = session.user.email ?? '';
  const avatarUrl = session.user.user_metadata.avatar_url as string | undefined;
  const initial = email.charAt(0).toUpperCase();

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.refresh();
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="rounded-full p-1.5" aria-label="Account menu">
        <Avatar>
          <AvatarImage src={avatarUrl} alt={email} />
          <AvatarFallback>{initial}</AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem disabled className="text-muted-foreground">
          {email}
        </DropdownMenuItem>
        <DropdownMenuItem asChild className="min-h-11">
          <Link href={`/u/${session.user.id}`}>
            <UserRound />
            Your profile
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className="min-h-11">
          <Link href={PAGE_ROUTES.JOURNAL}>
            <BookOpen />
            My drinks
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className="min-h-11">
          <Link href={PAGE_ROUTES.ACCOUNT}>
            <Settings />
            Account
          </Link>
        </DropdownMenuItem>
        {MARKETPLACE_ENABLED && (
          <DropdownMenuItem asChild className="min-h-11">
            <Link href={PAGE_ROUTES.SELL}>
              <Store />
              Sell on Matchoji
            </Link>
          </DropdownMenuItem>
        )}
        <AdminMenuItem />
        <DropdownMenuItem className="min-h-11" onClick={handleSignOut}>
          <LogOut />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
