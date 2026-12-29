// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { TeaSectionLinks } from './tea-section-links';

const SECTIONS = [
  ['Teas', '/explore'],
  ['Learn', '/learn'],
  ['Regions', '/regions'],
  ['Tea shops', '/shops'],
] as const;

describe('TeaSectionLinks', () => {
  it.each(SECTIONS)('links the four sections and marks %s as the current page', (label, href) => {
    render(<TeaSectionLinks current={href} />);
    const nav = screen.getByRole('navigation', { name: 'Tea sections' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((l) => [l.textContent, l.getAttribute('href')])).toEqual(
      SECTIONS.map((s) => [...s])
    );
    expect(links.filter((l) => l.getAttribute('aria-current') === 'page')).toEqual([
      within(nav).getByRole('link', { name: label }),
    ]);
  });
});
