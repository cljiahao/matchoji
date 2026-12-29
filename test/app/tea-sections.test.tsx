// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { createFakeSupabase } from '../support/fake-supabase';

const supabase = vi.hoisted(() => ({ current: null as unknown }));
vi.mock('@/integrations/supabase/server', () => ({ createClient: async () => supabase.current }));
vi.mock('next/server', () => ({ connection: async () => {} }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/components/widgets/log-dialog', () => ({ LogDialog: () => null }));

import ExplorePage, { metadata as exploreMetadata } from '@/app/(public)/explore/page';
import LearnPage from '@/app/(public)/learn/page';
import RegionsPage from '@/app/(public)/regions/page';
import ShopsPage from '@/app/(public)/shops/page';

const none = { data: [], error: null };
const searchParams = Promise.resolve({});

function emptyServer() {
  const fake = createFakeSupabase({
    catalogue_teas: { ...none, count: 0 },
    regions: none,
    products: none,
    tea_production_stats: none,
    shop_locations: none,
  });
  supabase.current = {
    from: fake.client.from,
    auth: { getUser: async () => ({ data: { user: null }, error: null }) },
  };
}

const PAGES = [
  ['Teas', () => ExplorePage({ searchParams })],
  ['Learn', () => LearnPage()],
  ['Regions', () => RegionsPage({ searchParams })],
  ['Tea shops', () => ShopsPage({ searchParams })],
] as const;

describe('tea section links', () => {
  it.each(PAGES)('sit at the top of %s with it marked current', async (label, page) => {
    emptyServer();
    render(await page());
    const nav = screen.getByRole('navigation', { name: 'Tea sections' });
    expect(within(nav).getByRole('link', { name: label })).toHaveAttribute('aria-current', 'page');
    const heading = screen.getByRole('heading', { level: 1 });
    expect(nav.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('calls the tea catalogue "Teas"', async () => {
    emptyServer();
    render(await ExplorePage({ searchParams }));
    expect(screen.getByRole('heading', { level: 1, name: 'Teas' })).toBeInTheDocument();
    expect(exploreMetadata.title).toBe('Teas');
  });
});
