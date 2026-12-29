import Link from 'next/link';

import { PAGE_ROUTES } from '@/lib/constants/routes';
import { cn } from '@/lib/utils';

const SECTIONS = [
  { label: 'Teas', href: PAGE_ROUTES.EXPLORE },
  { label: 'Learn', href: PAGE_ROUTES.LEARN },
  { label: 'Regions', href: PAGE_ROUTES.REGIONS },
  { label: 'Tea shops', href: PAGE_ROUTES.SHOPS },
] as const;

export type TeaSection = (typeof SECTIONS)[number]['href'];

// The row that ties the tea pages together. Each page says which one it is, so the row renders on
// the server. Underlined tabs keep it apart from the filter and sort pills below it.
export function TeaSectionLinks({ current }: { current: TeaSection }) {
  return (
    <nav aria-label="Tea sections" className="border-border mb-8 overflow-x-auto border-b">
      <ul className="flex gap-6">
        {SECTIONS.map(({ label, href }) => (
          <li key={href} className="shrink-0">
            <Link
              href={href}
              aria-current={href === current ? 'page' : undefined}
              // The inset ring stays visible inside the scrolling row, which clips an outer one.
              className={cn(
                'focus-visible:ring-ring inline-flex min-h-11 min-w-11 items-center justify-center border-b-2 text-sm font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-inset',
                href === current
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
