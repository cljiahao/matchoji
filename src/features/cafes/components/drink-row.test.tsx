// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { DrinkListing } from '../types';
import { DrinkRow } from './drink-row';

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
    tasterAvg: null,
    tasterCount: 0,
    tasterDisclosedCount: 0,
    communityAvg: null,
    communityCount: 0,
  },
  cafe: { slug: 'kurasu', name: 'Kurasu', area: null, citySlug: 'singapore' },
};

describe('DrinkRow', () => {
  it('shows no score text for an unrated drink', () => {
    render(<DrinkRow drink={drink} />);
    expect(screen.getByRole('link')).toHaveAttribute('href', '/cafes/kurasu/hojicha-latte');
    expect(screen.queryByText('Not yet rated')).toBeNull();
  });

  it('names the café and its area on a list that spans cafés', () => {
    const cafe = { ...drink.cafe, area: 'Bugis' };
    render(<DrinkRow drink={{ ...drink, cafe }} showCafe showArea />);
    expect(screen.getByRole('link').textContent).toContain('Kurasu · Bugis · Latte');
  });

  it('places the action outside the link', () => {
    render(<DrinkRow drink={drink} action={<button type="button">Save</button>} />);
    const action = screen.getByRole('button', { name: 'Save' });
    expect(screen.getByRole('link')).not.toContainElement(action);
  });
});
