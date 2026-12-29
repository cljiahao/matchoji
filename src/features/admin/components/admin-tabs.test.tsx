// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';

import { AdminTabs } from './admin-tabs';

beforeEach(() => {
  window.history.replaceState(null, '', '/');
});

function setup(counts = { placeCount: 3, teaCount: 0, reportCount: 0 }, photo = <p>photo body</p>) {
  render(
    <AdminTabs
      {...counts}
      places={<p>places body</p>}
      teas={<p>teas body</p>}
      tasters={<p>tasters body</p>}
      reports={<p>reports body</p>}
      photo={photo}
      price={<p>price body</p>}
      shops={<p>shops body</p>}
    />
  );
}

const panelOf = (text: string) => screen.getByText(text).closest('[role=tabpanel]');

describe('AdminTabs', () => {
  it('opens on cafés and drinks, and shows a count only when there is work', () => {
    setup();

    expect(screen.getByRole('tab', { name: 'Cafés & drinks, 3 waiting' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    expect(screen.getByRole('tab', { name: 'Reports' })).toBeInTheDocument();
    expect(panelOf('places body')).toHaveAttribute('data-state', 'active');
    // Hidden by the panel's inactive-state class, which jsdom does not apply.
    expect(panelOf('teas body')).toHaveAttribute('data-state', 'inactive');
  });

  it('switches to the other tabs and writes the hash', async () => {
    setup();

    for (const [name, body, hash] of [
      ['Teas', 'teas body', '#teas'],
      ['Tea price', 'price body', '#price'],
      ['Tea shops', 'shops body', '#shops'],
    ]) {
      await userEvent.click(screen.getByRole('tab', { name }));
      expect(panelOf(body)).toHaveAttribute('data-state', 'active');
      expect(window.location.hash).toBe(hash);
    }
  });

  it('opens on the tab named in the hash', () => {
    window.history.replaceState(null, '', '/#photo');
    setup();

    expect(screen.getByRole('tab', { name: 'Tea photo' })).toHaveAttribute('aria-selected', 'true');
  });

  it('keeps what was typed in a panel when its tab is left and come back to', async () => {
    setup(undefined, <input aria-label="Credit" />);

    await userEvent.click(screen.getByRole('tab', { name: 'Tea photo' }));
    await userEvent.type(screen.getByLabelText('Credit'), 'Ippodo');
    await userEvent.click(screen.getByRole('tab', { name: 'Tea price' }));
    await userEvent.click(screen.getByRole('tab', { name: 'Tea photo' }));

    expect(screen.getByLabelText('Credit')).toHaveValue('Ippodo');
  });

  it('keeps the tab buttons 44px tall', () => {
    setup();
    for (const tab of screen.getAllByRole('tab')) expect(tab).toHaveClass('h-11');
  });
});
