// @vitest-environment jsdom
import { screen } from '@testing-library/react';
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
