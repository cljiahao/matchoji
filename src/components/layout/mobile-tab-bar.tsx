'use client';

import { Bookmark, Coffee, CupSoda, Home, Plus, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { LogDialog } from '@/components/widgets/log-dialog';
import { PAGE_ROUTES } from '@/lib/constants/routes';
import { cn } from '@/lib/utils';

function Tab({
  href,
  label,
  icon: Icon,
  active,
}: {
  href: string;
  label: string;
  icon: LucideIcon;
  active: boolean;
}) {
  return (
    <li className="flex-1">
      <Link
        href={href}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold',
          active ? 'text-brand' : 'text-muted-foreground'
        )}
      >
        <Icon aria-hidden="true" className="h-5 w-5" />
        {label}
      </Link>
    </li>
  );
}

// Phones get an app-style tab bar, so the header stays one clean row and rating a drink
// is always one thumb away. Search sits behind the header's search icon.
export function MobileTabBar() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Sections"
      className="border-border bg-background/95 fixed inset-x-0 bottom-0 z-50 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur-sm md:hidden"
    >
      <ul className="flex items-center">
        <Tab href={PAGE_ROUTES.HOME} label="Home" icon={Home} active={pathname === '/'} />
        <Tab
          href={PAGE_ROUTES.DRINKS}
          label="Drinks"
          icon={CupSoda}
          active={pathname.startsWith(PAGE_ROUTES.DRINKS)}
        />
        <li className="flex-1">
          <LogDialog
            trigger={
              <button
                type="button"
                className="text-brand flex w-full flex-col items-center gap-0.5 py-2 text-[11px] font-semibold"
              >
                <span className="bg-brand text-brand-foreground flex-center h-6 w-6 rounded-full">
                  <Plus aria-hidden="true" className="h-4 w-4" />
                </span>
                Rate
              </button>
            }
          />
        </li>
        <Tab
          href={PAGE_ROUTES.CAFES}
          label="Cafés"
          icon={Coffee}
          active={pathname.startsWith(PAGE_ROUTES.CAFES)}
        />
        <Tab
          href={PAGE_ROUTES.JOURNAL}
          label="My drinks"
          icon={Bookmark}
          active={pathname.startsWith(PAGE_ROUTES.JOURNAL)}
        />
      </ul>
    </nav>
  );
}
