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

import { CafeEditor } from './cafe-edit-form';

const ID = '11111111-1111-4111-8111-111111111111';
const BASE = 'https://x.supabase.co/storage/v1/object/public/product-images/';
const cafe = {
  id: ID,
  slug: 'kopi-hou',
  name: 'Kopi Hou',
  citySlug: 'singapore',
  area: null,
  address: null,
  lat: null,
  lng: null,
  instagramHandle: null,
  websiteUrl: null,
  status: 'approved' as const,
  createdAt: 'x',
  addedByName: null,
};
const onSaved = vi.fn();
const upload = vi.fn(async () => ({ error: null }));
const remove = vi.fn(async () => ({ data: [{}], error: null }));

beforeEach(() => {
  vi.clearAllMocks();
  stubCanvas();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function open(
  error: { code: string; message: string } | null = null,
  photo: { url: string; credit: string } | null = null
) {
  const fake = createFakeSupabase({
    cafe_photos: { data: error ? null : [{ cafe_id: ID }], error },
    'rpc:update_cafe': { data: null, error: null },
  });
  supabase.current = Object.assign(fake.client, {
    storage: {
      from: () => ({
        upload,
        remove,
        getPublicUrl: (path: string) => ({ data: { publicUrl: BASE + path } }),
      }),
    },
  });
  renderWithQuery(<CafeEditor cafe={{ ...cafe, photo }} onSaved={onSaved} />);
  return fake;
}

const click = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const choose = async () => {
  await userEvent.upload(
    screen.getByLabelText('Choose photo'),
    new File(['original'], 'a.png', { type: 'image/png' })
  );
  await userEvent.type(screen.getByLabelText('Photo credit'), 'foodcnl');
  await userEvent.click(screen.getByLabelText(/I took this photo/));
};

describe('CafeEditor photo', () => {
  it('records an uploaded file under the café folder', async () => {
    const fake = open();
    await choose();
    await click('Save photo');

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Photo saved.'));
    const row = fake.calls.find((c) => c.method === 'upsert')?.args[0] as Record<string, string>;
    expect(row).toMatchObject({ cafe_id: ID, credit: 'foodcnl' });
    expect(row.path).toMatch(new RegExp(`^cafes/${ID}/[0-9a-f-]{36}\\.jpg$`));
    expect(remove).not.toHaveBeenCalled();
  });

  it('says the database update is needed and deletes the uploaded file', async () => {
    open({ code: 'PGRST205', message: 'no table' });
    await choose();
    await click('Save photo');

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('Café photos need the database update first.')
    );
    expect(remove).toHaveBeenCalledTimes(1);
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('removes the row, then the file', async () => {
    const url = `${BASE}cafes/${ID}/old.jpg`;
    const fake = open(null, { url, credit: 'Old' });
    expect(screen.getByRole('img', { name: 'Photo of Kopi Hou' })).toHaveAttribute('src', url);
    await click('Remove photo');
    await click('Remove');

    await waitFor(() => expect(remove).toHaveBeenCalledWith([`cafes/${ID}/old.jpg`]));
    expect(fake.calls.map((c) => c.method)).toContain('delete');
  });

  it('holds Save café while a photo is unsaved', async () => {
    const fake = open();
    await userEvent.type(screen.getByLabelText('Name'), ' Cafe');
    await choose();
    await click('Save café');

    expect(toast.error).toHaveBeenCalledWith('Save the photo first, or clear it.');
    expect(fake.calls).toHaveLength(0);
    expect(onSaved).not.toHaveBeenCalled();
  });
});
