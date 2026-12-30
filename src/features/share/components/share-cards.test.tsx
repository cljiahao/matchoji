// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { SiteCard } from './share-cards';

describe('SiteCard', () => {
  it('carries the site tagline', () => {
    render(<SiteCard />);
    expect(screen.getByText('Find a hojicha or matcha worth the trip')).toBeInTheDocument();
  });
});
