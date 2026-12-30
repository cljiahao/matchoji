// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { makeReview } from '../../../../test/support/render';
import type { DrinkListing, TasterDrinkReview } from '../types';

import { VerdictCard } from './verdict-card';

const drink: DrinkListing = {
  id: 'd1',
  cafeId: 'c1',
  slug: 'hojicha-latte',
  name: 'Hojicha Latte',
  base: 'hojicha',
  style: 'latte',
  serving: 'both',
  price: 7.5,
  currency: 'SGD',
  photoUrl: null,
  photoCredit: null,
  teaProductId: null,
  status: 'approved',
  scores: {
    tasterAvg: 4,
    tasterCount: 1,
    tasterDisclosedCount: 0,
    communityAvg: null,
    communityCount: 0,
  },
  cafe: { slug: 'kurasu-bugis', name: 'Kurasu', area: 'Bugis', citySlug: 'singapore' },
};

const entry = (over: Parameters<typeof makeReview>[0] = {}): TasterDrinkReview => ({
  drink,
  review: makeReview({
    productId: null,
    drinkId: 'd1',
    reviewerName: 'Mei',
    authorId: 'u1',
    notes: 'Deep roast.\nNot too sweet.',
    tastedOn: '2026-11-05',
    byTrustedTaster: true,
    ...over,
  }),
});

describe('VerdictCard', () => {
  it('shows the drink, café, stars, notes, taster and tasting date', () => {
    render(<VerdictCard entry={entry()} />);
    expect(screen.getByRole('link', { name: 'Hojicha Latte' }).getAttribute('href')).toBe(
      '/cafes/kurasu-bugis/hojicha-latte'
    );
    expect(screen.getByRole('link', { name: 'Kurasu' }).getAttribute('href')).toBe(
      '/cafes/kurasu-bugis'
    );
    expect(screen.getByRole('article').textContent).toContain('4.0 out of 5 stars');
    expect(screen.getByText(/Deep roast/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Mei' }).getAttribute('href')).toBe('/u/u1');
    expect(screen.getByText('Trusted taster')).toBeTruthy();
    expect(screen.getByText('Nov 5, 2026').getAttribute('datetime')).toBe('2026-11-05');
  });

  it('leaves the café out when asked', () => {
    render(<VerdictCard entry={entry()} showCafe={false} />);
    expect(screen.queryByRole('link', { name: 'Kurasu' })).toBeNull();
  });

  it('labels a disclosed review', () => {
    render(<VerdictCard entry={entry({ disclosure: 'gifted' })} />);
    expect(screen.getByText('Gifted')).toBeTruthy();
  });

  it('does not link a taster with no name', () => {
    render(<VerdictCard entry={entry({ reviewerName: 'Former taster', authorId: null })} />);
    expect(screen.getByText('Former taster')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Former taster' })).toBeNull();
  });

  it('shows the review photo and the post link only when there are ones', () => {
    const view = render(<VerdictCard entry={entry()} />);
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.queryByRole('link', { name: /See the post/ })).toBeNull();
    view.unmount();

    render(
      <VerdictCard
        entry={entry({
          photoUrl: 'https://x.test/r.jpg',
          instagramUrl: 'https://www.instagram.com/p/abc/',
        })}
      />
    );
    expect(screen.getByRole('img', { name: 'Photo of Hojicha Latte' }).getAttribute('src')).toBe(
      'https://x.test/r.jpg'
    );
    expect(screen.getByRole('link', { name: /See the post/ }).getAttribute('href')).toBe(
      'https://www.instagram.com/p/abc/'
    );
  });
});
