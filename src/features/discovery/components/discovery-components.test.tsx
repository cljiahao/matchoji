// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { tea } from '../test-utils';
import { SimilarTeas } from './similar-teas';
import { TeaHighlights } from './tea-highlights';

describe('TeaHighlights', () => {
  it('lists each line, and renders nothing without any', () => {
    const { container, rerender } = render(
      <TeaHighlights lines={['Highest rated from Uji', 'Top 10% of hojicha on Matchoji']} />
    );
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText('Highest rated from Uji')).toBeInTheDocument();
    rerender(<TeaHighlights lines={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('SimilarTeas', () => {
  it('shows a shelf of teas, and renders nothing when there are none', () => {
    const { container, rerender } = render(
      <SimilarTeas teas={[tea({ name: 'Sayaka' }), tea({ name: 'Unkaku' })]} category="matcha" />
    );
    expect(screen.getByRole('heading', { name: 'Similar teas' })).toBeInTheDocument();
    expect(screen.getByText('Sayaka')).toBeInTheDocument();
    rerender(<SimilarTeas teas={[]} category="matcha" />);
    expect(container).toBeEmptyDOMElement();
  });
});
