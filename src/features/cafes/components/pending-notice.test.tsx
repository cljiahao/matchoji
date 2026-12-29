// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { PendingNotice } from './pending-notice';

describe('PendingNotice', () => {
  it('says the café is awaiting review', () => {
    render(<PendingNotice kind="café" />);
    expect(screen.getByRole('status').textContent).toMatch(/Awaiting review/);
    expect(screen.getByRole('status').textContent).toMatch(/this café/);
  });

  it('names a drink', () => {
    render(<PendingNotice kind="drink" />);
    expect(screen.getByRole('status').textContent).toMatch(/this drink/);
  });

  it('tells the person who added it that they can rate it now', () => {
    render(<PendingNotice kind="drink" mine />);
    expect(screen.getByRole('status').textContent).toMatch(/You can rate it now/);
  });

  it('tells anyone else that rating opens on approval', () => {
    render(<PendingNotice kind="drink" />);
    expect(screen.getByRole('status').textContent).not.toMatch(/You can rate/);
    expect(screen.getByRole('status').textContent).toMatch(/rating opens/);
  });
});
