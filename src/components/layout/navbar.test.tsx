// @vitest-environment jsdom
import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createFakeBrowserClient, makeSession } from '../../../test/support/fake-browser-client';
import { renderWithQuery } from '../../../test/support/render';

const supabase = vi.hoisted(() => ({ current: null as unknown }));
vi.mock('@/integrations/supabase/client', () => ({ createClient: () => supabase.current }));

const pathname = vi.hoisted(() => ({ current: '/' }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
  usePathname: () => pathname.current,
}));

import { Navbar } from './navbar';

beforeEach(() => {
  supabase.current = createFakeBrowserClient().client;
  pathname.current = '/';
});

describe('Navbar', () => {
  it('has Drinks, Cafés and Teas, search and the rating button', async () => {
    renderWithQuery(<Navbar />);

    expect(screen.getByRole('link', { name: 'Matchoji' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Drinks' })).toHaveAttribute('href', '/drinks');
    expect(screen.getByRole('link', { name: 'Cafés' })).toHaveAttribute('href', '/cafes');
    expect(screen.getByRole('link', { name: 'Teas' })).toHaveAttribute('href', '/explore');
    for (const name of ['Top', 'Tasters', 'Learn', 'Regions']) {
      expect(screen.queryByRole('link', { name })).not.toBeInTheDocument();
    }
    expect(screen.queryByRole('button', { name: 'At home' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Rate a drink' })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /notification/i })).not.toBeInTheDocument();
  });

  it('adds the bell and the account menu when signed in', async () => {
    supabase.current = createFakeBrowserClient({ session: makeSession() }).client;
    renderWithQuery(<Navbar />);
    expect(await screen.findByRole('button', { name: 'Account menu' })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /notification/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Sign in' })).not.toBeInTheDocument();
  });

  // Explore and Search lead with their own search, so the bar's would be a second one.
  it.each(['/explore', '/search'])('hides the search pill on %s', (path) => {
    pathname.current = path;
    renderWithQuery(<Navbar />);
    expect(screen.queryByRole('search')).not.toBeInTheDocument();
  });

  it('searches cafés, drinks and teas from the pill', () => {
    pathname.current = '/cafes';
    renderWithQuery(<Navbar />);
    expect(screen.getByRole('search')).toHaveAttribute('action', '/search');
    const input = screen.getByRole('searchbox', { name: 'Search cafés, drinks and teas' });
    expect(input).toHaveAttribute('name', 'q');
    expect(input).toHaveAttribute('placeholder', 'Cafés, drinks, teas');
  });

  it.each([
    ['/drinks', 'Drinks'],
    ['/cafes/kurasu-bugis/hojicha-latte', 'Cafés'],
    ['/explore', 'Teas'],
    ['/products/p1', 'Teas'],
    ['/learn', 'Teas'],
    ['/regions', 'Teas'],
    ['/shops', 'Teas'],
    ['/journal', null],
  ])('marks the section on %s', (path, marked) => {
    pathname.current = path;
    renderWithQuery(<Navbar />);
    for (const name of ['Drinks', 'Cafés', 'Teas']) {
      const link = screen.getByRole('link', { name });
      if (name === marked) expect(link).toHaveAttribute('aria-current', 'page');
      else expect(link).not.toHaveAttribute('aria-current');
    }
  });

  // Signed-out phone users have no account menu, so the links can't hide behind it.
  it('hands section links to the tab bar on narrow screens', () => {
    renderWithQuery(<Navbar />);
    expect(screen.getByRole('link', { name: 'Cafés' }).closest('ul')).toHaveClass(
      'hidden',
      'md:flex'
    );
  });

  it('points the search icon at site search wherever the field is hidden', () => {
    renderWithQuery(<Navbar />);
    expect(screen.getByRole('link', { name: 'Search' })).toHaveAttribute('href', '/search');
    expect(screen.getByRole('link', { name: 'Search' })).toHaveClass('lg:hidden');
    expect(screen.queryByRole('link', { name: 'Explore teas' })).not.toBeInTheDocument();
  });

  it('shows sign-in as a secondary button next to the primary rating button', async () => {
    renderWithQuery(<Navbar />);
    const signIn = await screen.findByRole('button', { name: 'Sign in' });
    expect(signIn.className).toMatch(/border/);
  });

  it('keeps the wordmark from shrinking into the first link, and the rating button 44px tall', () => {
    renderWithQuery(<Navbar />);
    expect(screen.getByRole('link', { name: 'Matchoji' })).toHaveClass('shrink-0', 'min-h-11');
    expect(screen.getByRole('button', { name: 'Rate a drink' })).toHaveClass('min-h-11');
  });
});
