// @vitest-environment jsdom
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { stubCanvas } from '../../../../test/support/canvas';
import { createFakeSupabase } from '../../../../test/support/fake-supabase';
import { renderWithQuery } from '../../../../test/support/render';

const supabase = vi.hoisted(() => ({ current: null as unknown }));
vi.mock('@/integrations/supabase/client', () => ({ createClient: () => supabase.current }));
const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));
const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn(), message: vi.fn() }));
vi.mock('sonner', () => ({ toast }));

import { DrinkEditor } from './drink-edit-form';

const ID = '11111111-1111-4111-8111-111111111111';
const BASE = 'https://x.supabase.co/storage/v1/object/public/product-images/';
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
  photoUrl: `${BASE}drinks/${ID}/old.jpg`,
  photoCredit: 'Old credit',
  teaProductId: null,
  status: 'approved' as const,
  createdAt: 'x',
  addedByName: null,
};
const onSaved = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  stubCanvas();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function open() {
  const fake = createFakeSupabase({ 'rpc:update_drink': { data: null, error: null } });
  supabase.current = Object.assign(fake.client, {
    storage: {
      from: () => ({
        upload: async () => ({ error: null }),
        remove: async () => ({ data: [{}], error: null }),
        getPublicUrl: (path: string) => ({ data: { publicUrl: BASE + path } }),
      }),
    },
  });
  renderWithQuery(<DrinkEditor drink={drink} teas={[]} onSaved={onSaved} />);
  return fake;
}

const sent = async (fake: ReturnType<typeof open>) => {
  await waitFor(() => expect(router.refresh).toHaveBeenCalled());
  return (fake.calls[0].args[0] as { fields: Record<string, string> }).fields;
};
const creditBox = () => screen.getByLabelText('Photo credit');
const click = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const choose = () =>
  userEvent.upload(
    screen.getByLabelText('Choose photo'),
    new File(['original'], 'a.png', { type: 'image/png' })
  );

describe('DrinkEditor photo', () => {
  it('gives the control the current photo and credit', () => {
    open();
    expect(screen.getByRole('img', { name: 'Photo of Hojicha latte' })).toHaveAttribute(
      'src',
      drink.photoUrl
    );
    expect(creditBox()).toHaveValue('Old credit');
  });

  it('records a new photo with its link and credit', async () => {
    const fake = open();
    await choose();
    await userEvent.click(screen.getByLabelText(/I took this photo/));
    await click('Save photo');

    const fields = await sent(fake);
    expect(fields.photo_url).toMatch(new RegExp(`^${BASE}drinks/${ID}/[0-9a-f-]{36}\\.jpg$`));
    expect(fields.photo_credit).toBe('Old credit');
  });

  it('records a credit change without touching the link', async () => {
    const fake = open();
    await userEvent.clear(creditBox());
    await userEvent.type(creditBox(), 'New credit');
    await click('Save photo');

    expect(await sent(fake)).toStrictEqual({ photo_credit: 'New credit' });
  });

  it('empties both on remove', async () => {
    const fake = open();
    await click('Remove photo');
    await click('Remove');

    expect(await sent(fake)).toStrictEqual({ photo_url: '', photo_credit: '' });
  });

  it.each([
    ['a chosen file', choose],
    ['an edited credit', () => userEvent.type(creditBox(), ' more')],
  ])('holds Save drink while there is %s', async (_, change) => {
    const fake = open();
    await userEvent.type(screen.getByLabelText('Name'), ' large');
    await change();
    await click('Save drink');

    expect(toast.error).toHaveBeenCalledWith('Save the photo first, or clear it.');
    expect(fake.calls).toHaveLength(0);
    expect(onSaved).not.toHaveBeenCalled();

    await click('Clear changes');
    await click('Save drink');
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(await sent(fake)).toStrictEqual({ name: 'Hojicha latte large' });
  });
});
