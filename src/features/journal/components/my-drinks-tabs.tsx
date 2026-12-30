import Link from 'next/link';

import { cn } from '@/lib/utils';

import { MY_DRINKS_TABS, myDrinksTabHref, type MyDrinksTab } from '../lib/my-drinks';

// Links, not client-side tabs: each tab has its own address, so back, forward and shared links
// work, and the server reads only what the open one shows.
export function MyDrinksTabs({ current }: { current: MyDrinksTab }) {
  return (
    <nav aria-label="My drinks" className="border-border mt-6 border-b">
      <ul className="flex gap-6">
        {MY_DRINKS_TABS.map(({ id, label }) => (
          <li key={id}>
            <Link
              href={myDrinksTabHref(id)}
              aria-current={id === current ? 'page' : undefined}
              className={cn(
                'focus-visible:ring-ring inline-flex min-h-11 min-w-11 items-center justify-center border-b-2 text-sm font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-inset',
                id === current
                  ? 'border-foreground'
                  : 'text-muted-foreground hover:text-foreground border-transparent'
              )}
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
