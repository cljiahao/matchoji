// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import NotFound from './not-found';

describe('public not-found page', () => {
  it('links cafés, drinks and teas', () => {
    render(<NotFound />);

    for (const [name, href] of [
      ['Browse cafés', '/cafes'],
      ['Drinks', '/drinks'],
      ['Explore teas', '/explore'],
    ]) {
      expect(screen.getByRole('link', { name })).toHaveAttribute('href', href);
    }
    expect(screen.queryByRole('link', { name: 'Top drinks' })).not.toBeInTheDocument();
  });
});
