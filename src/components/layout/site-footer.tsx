import Link from 'next/link';

import { LinkList, type LinkItem } from '@/components/widgets';
import { LogDialog } from '@/components/widgets/log-dialog';
import { CITIES, drinksHref } from '@/features/cafes';
import { PAGE_ROUTES } from '@/lib/constants/routes';
import { SITE_TAGLINE } from '@/lib/constants/site';
import { ThemeToggle } from './theme-toggle';

// Photos are packshots shared with the makers' leave; a GitHub issue is the takedown route.
const PHOTO_REMOVAL_URL =
  'https://github.com/cljiahao/matchoji/issues/new?title=Photo%20removal%20request';
const INSTAGRAM_URL = 'https://www.instagram.com/foodcnl/';

interface SiteFooterProps {
  links?: LinkItem[];
}

const LINK_CLASS = 'inline-block py-3 font-semibold hover:underline';

const GROUPS = [
  {
    id: 'footer-find',
    title: 'Find a drink',
    links: [
      { label: 'Drinks', href: PAGE_ROUTES.DRINKS },
      { label: 'Cafés', href: PAGE_ROUTES.CAFES },
      ...CITIES.map((city) => ({ label: city.name, href: drinksHref({ city: city.slug }) })),
    ],
  },
  {
    id: 'footer-home',
    title: 'Make it at home',
    links: [
      { label: 'Teas', href: PAGE_ROUTES.EXPLORE },
      { label: 'Learn', href: PAGE_ROUTES.LEARN },
      { label: 'Regions', href: PAGE_ROUTES.REGIONS },
      { label: 'Tea shops', href: PAGE_ROUTES.SHOPS },
    ],
  },
];

function Group({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 id={id} className="text-muted-foreground font-medium">
        {title}
      </h2>
      <ul aria-labelledby={id} className="mt-1 flex flex-col items-start">
        {children}
      </ul>
    </div>
  );
}

export function SiteFooter({ links = [] }: SiteFooterProps) {
  return (
    <footer className="border-border w-full border-t">
      <div className="max-w-site mx-auto grid grid-cols-2 gap-x-6 gap-y-8 px-6 pt-10 pb-8 sm:grid-cols-4">
        <div className="col-span-2 sm:col-span-1">
          <h2 className="text-brand text-lg font-extrabold tracking-tight">Matchoji</h2>
          <p className="text-muted-foreground mt-1 max-w-xs text-sm">{SITE_TAGLINE}.</p>
        </div>

        <nav aria-label="More from Matchoji" className="col-span-2 text-sm sm:col-span-3">
          <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3">
            {GROUPS.map((group) => (
              <Group key={group.id} id={group.id} title={group.title}>
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className={LINK_CLASS}>
                      {link.label}
                    </Link>
                  </li>
                ))}
              </Group>
            ))}
            <Group id="footer-about" title="About">
              <li>
                <Link href={PAGE_ROUTES.HOW_WE_RATE} className={LINK_CLASS}>
                  How we rate
                </Link>
              </li>
              <li>
                <LogDialog
                  initial={{ kind: 'drink', addCafe: true }}
                  trigger={
                    <button type="button" className={`${LINK_CLASS} text-left`}>
                      Suggest a café
                    </button>
                  }
                />
              </li>
              <li>
                <a
                  href={INSTAGRAM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={LINK_CLASS}
                >
                  foodcnl on Instagram
                </a>
              </li>
              {links.length > 0 && (
                <li className="py-1.5">
                  <LinkList links={links} className="text-muted-foreground" />
                </li>
              )}
            </Group>
          </div>
        </nav>
      </div>

      <div className="max-w-site mx-auto px-6">
        <div className="border-border text-muted-foreground flex flex-col gap-2 border-t py-5 text-xs sm:flex-row sm:items-center sm:justify-between sm:gap-6">
          <p>© {new Date().getFullYear()} Matchoji</p>
          <a
            href={PHOTO_REMOVAL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center self-start underline hover:no-underline sm:mr-auto sm:self-auto"
          >
            Photo removal requests
          </a>
          <ThemeToggle />
        </div>
      </div>
    </footer>
  );
}
