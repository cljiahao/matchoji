// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { SignInPromptProvider } from '@/features/auth';
import { createFakeBrowserClient, makeSession } from '../../../test/support/fake-browser-client';
import { renderWithQuery } from '../../../test/support/render';

const supabase = vi.hoisted(() => ({ current: null as unknown }));
vi.mock('@/integrations/supabase/client', () => ({ createClient: () => supabase.current }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
  usePathname: () => '/',
}));

const marketplace = vi.hoisted(() => ({ enabled: false }));
vi.mock('@/lib/constants/env', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/constants/env')>()),
  get MARKETPLACE_ENABLED() {
    return marketplace.enabled;
  },
}));

import { SiteFooter } from './site-footer';

beforeEach(() => {
  supabase.current = createFakeBrowserClient().client;
});

// The add-café flow loads on first use; loading it here keeps that out of a test's timeout.
beforeAll(async () => {
  await import('@/features/cafes/components/drink-log-flow');
}, 60_000);

describe('SiteFooter', () => {
  it('lists each group with its links', () => {
    renderWithQuery(<SiteFooter />);
    for (const [group, links] of [
      [
        'Find a drink',
        [
          ['Drinks', '/drinks'],
          ['Cafés', '/cafes'],
          ['Singapore', '/drinks?city=singapore'],
          ['Johor Bahru', '/drinks?city=johor-bahru'],
        ],
      ],
      [
        'Make it at home',
        [
          ['Teas', '/explore'],
          ['Learn', '/learn'],
          ['Regions', '/regions'],
          ['Tea shops', '/shops'],
        ],
      ],
      [
        'About',
        [
          ['How we rate', '/about/how-we-rate'],
          ['foodcnl on Instagram', 'https://www.instagram.com/foodcnl/'],
        ],
      ],
    ] as const) {
      const list = screen.getByRole('list', { name: group });
      for (const [name, href] of links) {
        expect(within(list).getByRole('link', { name })).toHaveAttribute('href', href);
      }
    }
    expect(screen.getByText('Find a hojicha or matcha worth the trip.')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Tea supply' })).toBeNull();
  });

  it('heads each group, so screen reader users can jump between them', () => {
    renderWithQuery(<SiteFooter />);
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Matchoji',
      'Find a drink',
      'Make it at home',
      'About',
    ]);
  });

  it('asks a signed-out visitor to sign in before suggesting a café', async () => {
    const fake = createFakeBrowserClient();
    supabase.current = fake.client;
    renderWithQuery(
      <SignInPromptProvider>
        <SiteFooter />
      </SignInPromptProvider>
    );
    const suggest = screen.getByRole('button', { name: 'Suggest a café' });
    await waitFor(() => expect(suggest).toBeEnabled());
    await userEvent.click(suggest);
    expect(await screen.findByRole('dialog', { name: 'Join Matchoji' })).toBeInTheDocument();
    expect(screen.getByText('Sign in to add a café.')).toBeInTheDocument();
  });

  it('opens the add-café step for a signed-in visitor', async () => {
    supabase.current = createFakeBrowserClient({ session: makeSession() }).client;
    renderWithQuery(<SiteFooter />);
    const suggest = screen.getByRole('button', { name: 'Suggest a café' });
    await waitFor(() => expect(suggest).toBeEnabled());
    await userEvent.click(suggest);
    expect(await screen.findByRole('dialog', { name: 'Rate a drink' })).toBeInTheDocument();
    expect(await screen.findByText(/^Add the café\./)).toBeInTheDocument();
  });

  it('has no Sell link and no hobby copy, even with the marketplace on', () => {
    marketplace.enabled = true;
    try {
      renderWithQuery(<SiteFooter />);
      expect(screen.queryByRole('link', { name: /Sell/ })).toBeNull();
      expect(screen.queryByText(/hobby/i)).toBeNull();
    } finally {
      marketplace.enabled = false;
    }
  });

  it('renders extra links from the prop', () => {
    renderWithQuery(<SiteFooter links={[{ label: 'Terms', href: '/terms' }]} />);
    expect(screen.getByRole('link', { name: 'Terms' })).toHaveAttribute('href', '/terms');
  });

  it('carries the fine print and the photo takedown link', () => {
    renderWithQuery(<SiteFooter />);
    expect(screen.getByText(`© ${new Date().getFullYear()} Matchoji`)).toBeInTheDocument();
    const link = screen.getByRole('link', { name: 'Photo removal requests' });
    expect(link).toHaveAttribute('href', expect.stringContaining('github.com/cljiahao/matchoji'));
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });
});
