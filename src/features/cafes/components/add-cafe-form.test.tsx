// @vitest-environment jsdom
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { renderWithQuery } from '../../../../test/support/render';

vi.mock('@/integrations/supabase/client', () => ({ createClient: () => ({}) }));

import { AddCafeForm } from './add-cafe-form';

const show = () => renderWithQuery(<AddCafeForm onAdded={vi.fn()} onCancel={vi.fn()} />);
const city = () => screen.getByRole('combobox', { name: 'City' });

afterEach(() => {
  window.history.replaceState(null, '', '/');
  document.cookie = 'matchoji-city=; max-age=0; path=/';
});

describe('AddCafeForm city', () => {
  it('starts from ?city=', () => {
    window.history.replaceState(null, '', '/cafes?city=johor-bahru');
    show();
    expect(city()).toHaveTextContent('Johor Bahru');
  });

  it('falls back to the city cookie', () => {
    document.cookie = 'matchoji-city=johor-bahru; path=/';
    show();
    expect(city()).toHaveTextContent('Johor Bahru');
  });

  it('defaults to Singapore', () => {
    show();
    expect(city()).toHaveTextContent('Singapore');
  });
});

describe('AddCafeForm extra fields', () => {
  it('shows name and city, with the rest behind a toggle', async () => {
    show();
    expect(screen.getByLabelText('Café name')).toBeVisible();
    expect(screen.getByLabelText('Area (optional)')).not.toBeVisible();

    await userEvent.click(screen.getByRole('button', { name: 'Add area, address or links' }));

    expect(screen.getByLabelText('Area (optional)')).toBeVisible();
  });

  it('opens by itself and focuses a hidden field that has an error', async () => {
    renderWithQuery(<AddCafeForm initialName="Kissa" onAdded={vi.fn()} onCancel={vi.fn()} />);
    const toggle = screen.getByRole('button', { name: 'Add area, address or links' });
    await userEvent.click(toggle);
    await userEvent.type(screen.getByLabelText('Website (optional)'), 'nope');
    await userEvent.click(toggle);

    await userEvent.click(screen.getByRole('button', { name: 'Add café' }));

    await waitFor(() => expect(screen.getByLabelText('Website (optional)')).toHaveFocus());
    expect(screen.getByText('Start with https://')).toBeVisible();
  });
});
