// @vitest-environment jsdom
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createFakeSupabase } from '../../../../test/support/fake-supabase';
import { renderWithQuery } from '../../../../test/support/render';

const supabase = vi.hoisted(() => ({ current: null as unknown }));
vi.mock('@/integrations/supabase/client', () => ({ createClient: () => supabase.current }));
const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));
const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn(), message: vi.fn() }));
vi.mock('sonner', () => ({ toast }));

import { CafeEditForm, changedFields } from './cafe-edit-form';
import { DrinkEditForm, changedDrinkFields } from './drink-edit-form';

const ID = '11111111-1111-4111-8111-111111111111';
const SITE = 'https://matchoji.example';
const TEA = '33333333-3333-4333-8333-333333333333';
const cafe = {
  id: ID,
  slug: 'kopi-hou',
  name: 'Kopi Hou',
  citySlug: 'singapore',
  area: 'Tiong Bahru',
  address: null,
  lat: 1.28,
  lng: 103.8,
  instagramHandle: null,
  websiteUrl: null,
  status: 'approved' as const,
  createdAt: 'x',
  addedByName: null,
};
const drink = {
  id: ID,
  cafeId: 'c1',
  cafeName: 'Kopi Hou',
  cafeSlug: 'kopi-hou',
  cafeStatus: 'approved' as const,
  slug: 'hojicha-latte',
  currency: 'SGD' as const,
  name: 'Hojicha latte',
  base: 'hojicha' as const,
  style: 'latte' as const,
  serving: 'hot' as const,
  price: 7,
  photoUrl: null,
  photoCredit: null,
  teaProductId: null,
  status: 'approved' as const,
  createdAt: 'x',
  addedByName: null,
};

beforeEach(() => vi.clearAllMocks());

describe('CafeEditForm', () => {
  it('sends only what changed to update_cafe', async () => {
    const fake = createFakeSupabase({ 'rpc:update_cafe': { data: null, error: null } });
    supabase.current = fake.client;
    renderWithQuery(<CafeEditForm cafes={[cafe]} siteUrl={SITE} />);

    await userEvent.selectOptions(screen.getByLabelText('Café'), ID);
    await userEvent.type(screen.getByLabelText('Instagram handle (no @)'), 'kopihou');
    await userEvent.click(screen.getByRole('button', { name: 'Save café' }));

    await waitFor(() => expect(router.refresh).toHaveBeenCalled());
    expect(fake.calls[0].args).toEqual([{ cafe: ID, fields: { instagram_handle: 'kopihou' } }]);
  });

  it('does not call the database when nothing changed or the input is invalid', async () => {
    const fake = createFakeSupabase({});
    supabase.current = fake.client;
    renderWithQuery(<CafeEditForm cafes={[cafe]} siteUrl={SITE} />);
    await userEvent.selectOptions(screen.getByLabelText('Café'), ID);

    await userEvent.click(screen.getByRole('button', { name: 'Save café' }));
    expect(toast.message).toHaveBeenCalledWith('Nothing changed.');

    await userEvent.type(screen.getByLabelText('Website (https)'), 'http://insecure.test');
    await userEvent.click(screen.getByRole('button', { name: 'Save café' }));
    expect(toast.error).toHaveBeenCalled();
    expect(fake.calls).toHaveLength(0);
  });

  async function openCafe(results: Parameters<typeof createFakeSupabase>[0] = {}) {
    const fake = createFakeSupabase(results);
    supabase.current = fake.client;
    renderWithQuery(<CafeEditForm cafes={[cafe]} siteUrl={SITE} />);
    await userEvent.selectOptions(screen.getByLabelText('Café'), ID);
    return fake;
  }
  const paste = () => screen.getByLabelText('Google Maps link or “lat, lng”');

  it('fills both coordinates from a pasted Google Maps link and saves them', async () => {
    const fake = await openCafe({ 'rpc:update_cafe': { data: null, error: null } });
    await userEvent.click(paste());
    await userEvent.paste('https://www.google.com/maps/place/Kopi/@1.3,103.9,17z/!3d1.29!4d103.85');
    await userEvent.click(screen.getByRole('button', { name: 'Save café' }));

    await waitFor(() => expect(router.refresh).toHaveBeenCalled());
    expect(fake.calls[0].args).toEqual([{ cafe: ID, fields: { lat: 1.29, lng: 103.85 } }]);
  });

  it('explains that a short link holds no coordinates', async () => {
    await openCafe();
    await userEvent.click(paste());
    await userEvent.paste('https://maps.app.goo.gl/x');
    expect(screen.getByText(/That is a short link/)).toBeInTheDocument();
    expect(screen.getByLabelText('Latitude')).toHaveValue('1.28');
  });

  it('puts the earlier coordinates back when the text stops being readable', async () => {
    await openCafe();
    await userEvent.type(paste(), '1.3, 200');
    expect(screen.getByLabelText('Latitude')).toHaveValue('1.28');
    expect(screen.getByLabelText('Longitude')).toHaveValue('103.8');
  });

  it('keeps a saved pin when the paste box is cleared afterwards', async () => {
    const fake = await openCafe({ 'rpc:update_cafe': { data: null, error: null } });
    await userEvent.click(paste());
    await userEvent.paste('1.29, 103.85');
    await userEvent.click(screen.getByRole('button', { name: 'Save café' }));
    await waitFor(() => expect(router.refresh).toHaveBeenCalled());

    await userEvent.clear(paste());
    expect(screen.getByLabelText('Latitude')).toHaveValue('1.29');
    await userEvent.type(screen.getByLabelText('Name'), ' Cafe');
    await userEvent.click(screen.getByRole('button', { name: 'Save café' }));

    await waitFor(() => expect(fake.calls).toHaveLength(2));
    expect(fake.calls[1].args).toEqual([
      { cafe: ID, fields: { name: 'Kopi Hou Cafe', lat: 1.29, lng: 103.85 } },
    ]);
  });

  it('keeps what was pasted when the save fails', async () => {
    await openCafe({ 'rpc:update_cafe': { data: null, error: { message: 'timeout' } } });
    await userEvent.click(paste());
    await userEvent.paste('1.29, 103.85');
    await userEvent.click(screen.getByRole('button', { name: 'Save café' }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('timeout'));
    expect(paste()).toHaveValue('1.29, 103.85');
    expect(screen.getByLabelText('Latitude')).toHaveValue('1.29');
  });

  it('offers the café page and its link', async () => {
    await openCafe();
    const copy = vi.fn(async () => undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: copy },
      configurable: true,
    });
    expect(screen.getByRole('link', { name: 'View page, Kopi Hou' })).toHaveAttribute(
      'href',
      '/cafes/kopi-hou'
    );
    fireEvent.click(screen.getByRole('button', { name: 'Copy link, Kopi Hou' }));
    await waitFor(() => expect(copy).toHaveBeenCalledWith(`${SITE}/c/kopi-hou`));
  });

  it('leaves a blanked coordinate alone', () => {
    const before = {
      name: 'a',
      city_slug: 'singapore',
      area: '',
      address: '',
      instagram_handle: '',
      website_url: '',
      lat: '1',
      lng: '2',
    };
    expect(changedFields(before, { ...before, lat: '', lng: '3' })).toEqual({ lng: 3 });
  });
});

describe('DrinkEditForm', () => {
  it('sends the photo, credit and tea link', async () => {
    const fake = createFakeSupabase({ 'rpc:update_drink': { data: null, error: null } });
    supabase.current = fake.client;
    renderWithQuery(
      <DrinkEditForm
        siteUrl={SITE}
        drinks={[drink]}
        teas={[
          {
            id: TEA,
            name: 'Hoji',
            brand: 'Farm',
            category: 'hojicha',
            imageUrl: null,
            imageCredit: null,
            shopUrl: null,
          },
        ]}
      />
    );

    await userEvent.selectOptions(screen.getByLabelText('Drink'), ID);
    await userEvent.type(screen.getByLabelText('Photo link (https)'), 'https://cdn.test/p.webp');
    await userEvent.type(screen.getByLabelText('Photo credit'), 'Kopi Hou');
    await userEvent.selectOptions(screen.getByLabelText('Tea it is made with'), TEA);
    await userEvent.click(screen.getByRole('button', { name: 'Save drink' }));

    await waitFor(() => expect(router.refresh).toHaveBeenCalled());
    expect(fake.calls[0].args).toEqual([
      {
        drink: ID,
        fields: {
          photo_url: 'https://cdn.test/p.webp',
          photo_credit: 'Kopi Hou',
          tea_product_id: TEA,
        },
      },
    ]);
  });

  it('shows the database error and keeps the form', async () => {
    const fake = createFakeSupabase({
      'rpc:update_drink': { data: null, error: { message: 'No such drink.' } },
    });
    supabase.current = fake.client;
    renderWithQuery(<DrinkEditForm drinks={[drink]} teas={[]} siteUrl={SITE} />);
    await userEvent.selectOptions(screen.getByLabelText('Drink'), ID);
    await userEvent.clear(screen.getByLabelText('Name'));
    await userEvent.type(screen.getByLabelText('Name'), 'Iced hojicha');
    await userEvent.click(screen.getByRole('button', { name: 'Save drink' }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('No such drink.'));
    expect(router.refresh).not.toHaveBeenCalled();
  });

  it('offers the drink page and its link', async () => {
    renderWithQuery(<DrinkEditForm drinks={[drink]} teas={[]} siteUrl={SITE} />);
    await userEvent.selectOptions(screen.getByLabelText('Drink'), ID);
    const copy = vi.fn(async () => undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: copy },
      configurable: true,
    });
    expect(screen.getByRole('link', { name: 'View page, Hojicha latte' })).toHaveAttribute(
      'href',
      '/cafes/kopi-hou/hojicha-latte'
    );
    fireEvent.click(screen.getByRole('button', { name: 'Copy link, Hojicha latte' }));
    await waitFor(() => expect(copy).toHaveBeenCalledWith(`${SITE}/cafes/kopi-hou/hojicha-latte`));
  });

  it('offers no page for a drink whose café is not listed', async () => {
    renderWithQuery(
      <DrinkEditForm drinks={[{ ...drink, cafeStatus: 'rejected' }]} teas={[]} siteUrl={SITE} />
    );
    await userEvent.selectOptions(screen.getByLabelText('Drink'), ID);
    expect(screen.queryByRole('link', { name: /View page/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Copy link/ })).not.toBeInTheDocument();
  });

  it('sends a blanked price as empty, which clears it', () => {
    const before = {
      name: 'a',
      base: 'matcha' as const,
      style: 'latte' as const,
      serving: 'hot' as const,
      price: '5',
      photo_url: '',
      photo_credit: '',
      tea_product_id: '',
    };
    expect(changedDrinkFields(before, { ...before, price: '' })).toEqual({ price: '' });
  });
});
