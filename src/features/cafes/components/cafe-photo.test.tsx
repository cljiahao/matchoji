// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { CafeListing } from '../types';
import { CafeCard } from './cafe-card';
import { CafePhotoFigure } from './cafe-photo';

const photo = { url: 'https://x.test/c.jpg', credit: 'foodcnl' };
const cafe: CafeListing = {
  id: 'c1',
  slug: 'kurasu-bugis',
  name: 'Kurasu',
  citySlug: 'singapore',
  area: 'Bugis',
  address: null,
  lat: null,
  lng: null,
  instagramHandle: null,
  websiteUrl: null,
  status: 'approved',
  drinkCount: 2,
  scores: {
    tasterAvg: null,
    tasterCount: 0,
    tasterDisclosedCount: 0,
    communityAvg: null,
    communityCount: 0,
  },
};

describe('CafeCard photo', () => {
  it('adds a decorative, lazy square', () => {
    const { container } = render(<CafeCard cafe={{ ...cafe, photo }} />);
    const img = container.querySelector('img');
    expect(img).toHaveAttribute('src', photo.url);
    expect(img).toHaveAttribute('alt', '');
    expect(img).toHaveAttribute('loading', 'lazy');
  });

  it('has no image or placeholder without one', () => {
    const { container } = render(<CafeCard cafe={{ ...cafe, photo: null }} />);
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByRole('link').firstElementChild?.tagName).toBe('H3');
  });

  it('drops a photo that fails to load', () => {
    const { container } = render(<CafeCard cafe={{ ...cafe, photo }} />);
    fireEvent.error(container.querySelector('img')!);
    expect(container.querySelector('img')).toBeNull();
  });
});

describe('CafePhotoFigure', () => {
  it('describes the photo and credits it', () => {
    render(<CafePhotoFigure photo={photo} name="Kurasu" />);
    expect(screen.getByRole('img', { name: 'Photo of Kurasu' })).toHaveAttribute('src', photo.url);
    expect(screen.getByText('Photo: foodcnl')).toBeInTheDocument();
  });

  it('goes with its credit when it fails, and comes back for a new file', () => {
    const { rerender } = render(<CafePhotoFigure photo={photo} name="Kurasu" />);
    fireEvent.error(screen.getByRole('img'));
    expect(screen.queryByRole('figure')).toBeNull();
    expect(screen.queryByText('Photo: foodcnl')).toBeNull();
    rerender(<CafePhotoFigure photo={{ ...photo, url: 'https://x.test/d.jpg' }} name="Kurasu" />);
    expect(screen.getByRole('img')).toBeInTheDocument();
  });
});
