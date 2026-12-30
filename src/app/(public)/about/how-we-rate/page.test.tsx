// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const hasTrustedTasters = vi.fn();
vi.mock('next/server', () => ({ connection: async () => undefined }));
vi.mock('@/integrations/supabase/server', () => ({ createClient: async () => ({}) }));
vi.mock('@/app/sitemap-counts', () => ({
  hasTrustedTasters: (...a: unknown[]) => hasTrustedTasters(...a),
}));

import HowWeRatePage from './page';

// A block body: a function returned from the hook would run again as its teardown.
beforeEach(() => {
  hasTrustedTasters.mockReset().mockResolvedValue(false);
});

describe('how-we-rate page', () => {
  it('renders the disclosure labels and the two-score rule', async () => {
    render(await HowWeRatePage());
    expect(screen.getByText('Invited')).toBeInTheDocument();
    expect(screen.getByText('Gifted')).toBeInTheDocument();
    expect(screen.getByText('Paid partnership')).toBeInTheDocument();
    expect(
      screen.getByText(/all count toward the taster score, and every one is labelled/)
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'One rating per person' })).toBeInTheDocument();
    expect(screen.getByText(/never mix them/)).toBeInTheDocument();
  });

  it('links the tasters page only once a trusted taster exists', async () => {
    hasTrustedTasters.mockResolvedValue(true);
    render(await HowWeRatePage());
    expect(screen.getByRole('link', { name: 'Meet the trusted tasters' })).toHaveAttribute(
      'href',
      '/tasters'
    );
  });

  it('leaves the link out while there is no trusted taster', async () => {
    render(await HowWeRatePage());
    expect(screen.queryByRole('link', { name: /trusted tasters/i })).not.toBeInTheDocument();
  });

  it('still explains the scoring when the count cannot be read', async () => {
    hasTrustedTasters.mockImplementation(async () => {
      throw new Error('down');
    });
    render(await HowWeRatePage());
    expect(screen.getByRole('heading', { level: 1, name: 'How we rate' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /trusted tasters/i })).not.toBeInTheDocument();
  });
});
