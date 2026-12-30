// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createFakeBrowserClient, makeSession } from '../../../test/support/fake-browser-client';
import { renderWithQuery } from '../../../test/support/render';

const supabase = vi.hoisted(() => ({ current: null as unknown }));
vi.mock('@/integrations/supabase/client', () => ({ createClient: () => supabase.current }));

const pathname = vi.hoisted(() => ({ current: '/' }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
  usePathname: () => pathname.current,
}));

import { MobileTabBar } from './mobile-tab-bar';

beforeEach(() => {
  supabase.current = createFakeBrowserClient().client;
  pathname.current = '/';
});

describe('MobileTabBar', () => {
  it.each([
    ['signed out', null],
    ['signed in', makeSession()],
  ])('has Home, Drinks, Rate, Cafés and My drinks when %s', (_, session) => {
    supabase.current = createFakeBrowserClient({ session }).client;
    renderWithQuery(<MobileTabBar />);
    const nav = screen.getByRole('navigation', { name: 'Sections' });
    expect(nav).toHaveClass('md:hidden');
    const labels = within(nav)
      .getAllByRole('listitem')
      .map((item) => item.textContent);
    expect(labels).toEqual(['Home', 'Drinks', 'Rate', 'Cafés', 'My drinks']);
    for (const [name, href] of [
      ['Home', '/'],
      ['Drinks', '/drinks'],
      ['Cafés', '/cafes'],
      ['My drinks', '/journal'],
    ]) {
      expect(screen.getByRole('link', { name })).toHaveAttribute('href', href);
    }
  });

  it.each([
    ['/', 'Home'],
    ['/drinks', 'Drinks'],
    ['/cafes/kurasu-bugis/hojicha-latte', 'Cafés'],
    ['/journal', 'My drinks'],
    ['/explore', null],
    ['/learn', null],
  ])('marks the tab on %s', (path, marked) => {
    pathname.current = path;
    renderWithQuery(<MobileTabBar />);
    const current = screen
      .getAllByRole('link')
      .filter((link) => link.getAttribute('aria-current') === 'page')
      .map((link) => link.textContent);
    expect(current).toEqual(marked ? [marked] : []);
  });

  it('opens the rating dialog from the middle tab, even when signed out', async () => {
    const fake = createFakeBrowserClient();
    supabase.current = fake.client;
    renderWithQuery(<MobileTabBar />);
    const rate = await screen.findByRole('button', { name: 'Rate' });
    await waitFor(() => expect(rate).toBeEnabled());
    await userEvent.click(rate);
    expect(await screen.findByRole('dialog', { name: 'Rate a drink' })).toBeInTheDocument();
    expect(fake.auth.signInWithOAuth).not.toHaveBeenCalled();
  });
});
