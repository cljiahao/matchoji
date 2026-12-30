'use client';

import { Plus, Search } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { LogDialog } from '@/components/widgets/log-dialog';
import { AuthStatus } from '@/features/auth';
import { NotificationBell } from '@/features/social';
import { PAGE_ROUTES } from '@/lib/constants/routes';
import { cn } from '@/lib/utils';

const NAV_LINKS = [
  { label: 'Drinks', href: PAGE_ROUTES.DRINKS, sections: [PAGE_ROUTES.DRINKS] },
  { label: 'Cafés', href: PAGE_ROUTES.CAFES, sections: [PAGE_ROUTES.CAFES] },
  {
    label: 'Teas',
    href: PAGE_ROUTES.EXPLORE,
    // Tea pages and the pages sharing the tea section links keep Teas marked.
    sections: [
      PAGE_ROUTES.EXPLORE,
      '/products',
      PAGE_ROUTES.LEARN,
      PAGE_ROUTES.REGIONS,
      PAGE_ROUTES.SHOPS,
    ],
  },
] as const;

function isActive(sections: readonly string[], pathname: string): boolean {
  return sections.some((section) => pathname === section || pathname.startsWith(`${section}/`));
}

interface SiteSearchFormProps {
  defaultValue?: string;
  size?: 'md' | 'lg';
  className?: string;
}

// A plain GET form so search works before hydration; the header and /search share it.
export function SiteSearchForm({ defaultValue, size = 'md', className }: SiteSearchFormProps) {
  return (
    <form action={PAGE_ROUTES.SEARCH} role="search" className={cn('relative', className)}>
      <Search
        aria-hidden="true"
        className={cn(
          'text-muted-foreground pointer-events-none absolute top-1/2 -translate-y-1/2',
          size === 'lg' ? 'left-5 h-5 w-5' : 'left-3.5 h-4 w-4'
        )}
      />
      <input
        // Remount on a new query: soft navigation keeps client state, and an uncontrolled
        // input would otherwise keep showing the previous search.
        key={defaultValue ?? ''}
        type="search"
        name="q"
        maxLength={80}
        defaultValue={defaultValue}
        placeholder={size === 'lg' ? 'Search cafés, drinks and teas' : 'Cafés, drinks, teas'}
        aria-label="Search cafés, drinks and teas"
        className={cn(
          'border-border placeholder:text-muted-foreground bg-background hover:border-input focus-visible:border-ring w-full rounded-full border transition-colors',
          size === 'lg'
            ? 'h-14 pr-5 pl-13 text-base focus-visible:shadow-sm'
            : 'h-11 pr-4 pl-10 text-sm md:h-10'
        )}
      />
    </form>
  );
}

export function Navbar() {
  const pathname = usePathname();

  return (
    <nav className="border-border bg-background/95 sticky top-0 z-50 w-full border-b backdrop-blur-sm">
      <div className="max-w-site mx-auto flex h-16 items-center gap-4 px-6 lg:gap-6">
        <Link
          href={PAGE_ROUTES.HOME}
          className="text-brand flex min-h-11 shrink-0 items-center gap-2 text-xl font-extrabold tracking-tight"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/image_assets/logo.svg" alt="" className="h-8 w-8" />
          Matchoji
        </Link>

        {/* Phones reach these through the bottom tab bar instead. */}
        <ul className="hidden items-center gap-4 md:flex lg:gap-6">
          {NAV_LINKS.map((link) => {
            const active = isActive(link.sections, pathname);
            return (
              <li key={link.href}>
                <Link
                  href={link.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'inline-block py-3 text-sm font-semibold transition-colors',
                    active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {link.label}
                </Link>
              </li>
            );
          })}
        </ul>

        <div className="ml-auto flex items-center gap-2 lg:gap-3">
          {/* Explore and Search have their own, so the bar's only shows elsewhere. */}
          {!pathname.startsWith(PAGE_ROUTES.EXPLORE) &&
            !pathname.startsWith(PAGE_ROUTES.SEARCH) && (
              <SiteSearchForm className="hidden lg:block lg:w-48 xl:w-72" />
            )}
          <Link
            href={PAGE_ROUTES.SEARCH}
            aria-label="Search"
            className="hover:bg-muted flex h-11 w-11 items-center justify-center rounded-full lg:hidden"
          >
            <Search aria-hidden="true" className="h-5 w-5" />
          </Link>
          <div className="hidden md:block">
            <LogDialog
              trigger={
                <Button className="min-h-11">
                  <Plus aria-hidden="true" />
                  Rate a drink
                </Button>
              }
            />
          </div>
          <NotificationBell />
          <AuthStatus />
        </div>
      </div>
    </nav>
  );
}
