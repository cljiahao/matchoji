// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PHOTO_TOO_LARGE, PHOTO_UNREADABLE } from '@/lib/images';

import { stubCanvas } from '../../../../test/support/canvas';
import { renderWithQuery } from '../../../../test/support/render';

const supabase = vi.hoisted(() => ({ current: null as unknown }));
vi.mock('@/integrations/supabase/client', () => ({ createClient: () => supabase.current }));
const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));
const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn(), message: vi.fn() }));
vi.mock('sonner', () => ({ toast }));

import { PhotoUploadControl } from './photo-upload-control';

const ID = '11111111-1111-4111-8111-111111111111';
const BASE = 'https://x.supabase.co/storage/v1/object/public/product-images/';
const OLD_PATH = `drinks/${ID}/old.jpg`;

let steps: string[];
const upload = vi.fn();
const remove = vi.fn();
const save = vi.fn();
const fromBucket = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  steps = [];
  upload.mockImplementation(async () => (steps.push('upload'), { error: null }));
  remove.mockImplementation(async (paths: string[]) => {
    steps.push(`delete ${paths[0]}`);
    return { data: [{}], error: null };
  });
  save.mockImplementation(async () => void steps.push('save'));
  fromBucket.mockReturnValue({
    upload,
    remove,
    getPublicUrl: (path: string) => ({ data: { publicUrl: BASE + path } }),
  });
  supabase.current = { storage: { from: fromBucket } };
  stubCanvas();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function open(url: string | null = BASE + OLD_PATH, credit: string | null = 'Old credit') {
  renderWithQuery(
    <PhotoUploadControl
      folder="drinks"
      entityId={ID}
      name="Hojicha latte"
      current={{ url, credit }}
      onSave={save}
    />
  );
}

const input = () => screen.getByLabelText('Choose photo');
const tick = () => screen.getByLabelText(/I took this photo/);
const saveButton = () => screen.getByRole('button', { name: 'Save photo' });
const creditBox = () => screen.getByLabelText('Photo credit');
const original = () => new File(['original'], 'IMG.png', { type: 'image/png' });

async function choose(file = original()) {
  await userEvent.upload(input(), file);
}

async function removePhoto() {
  await userEvent.click(screen.getByRole('button', { name: 'Remove photo' }));
  await userEvent.click(screen.getByRole('button', { name: 'Remove' }));
}

describe('PhotoUploadControl', () => {
  it('blocks a new photo until it has a credit and the tick', async () => {
    open(null, null);
    expect(saveButton()).toBeDisabled();
    await choose();
    expect(saveButton()).toBeDisabled();
    await userEvent.click(tick());
    expect(saveButton()).toBeDisabled();
    await userEvent.type(creditBox(), '   ');
    expect(saveButton()).toBeDisabled();
    await userEvent.type(creditBox(), 'foodcnl');
    expect(saveButton()).toBeEnabled();
    await userEvent.click(tick());
    expect(saveButton()).toBeDisabled();
    expect(creditBox()).toHaveAttribute('maxlength', '200');
  });

  it('uploads the redrawn JPEG, saves, then deletes the old file', async () => {
    open();
    const file = original();
    await choose(file);
    await userEvent.click(tick());
    await userEvent.click(saveButton());

    await waitFor(() => expect(router.refresh).toHaveBeenCalled());
    const [path, sent, options] = upload.mock.calls[0];
    expect(path).toMatch(new RegExp(`^drinks/${ID}/[0-9a-f-]{36}\\.jpg$`));
    expect(sent).not.toBe(file);
    expect(sent.type).toBe('image/jpeg');
    expect(options).toEqual({ contentType: 'image/jpeg' });
    expect(save).toHaveBeenCalledWith({ photo: { path, url: BASE + path }, credit: 'Old credit' });
    expect(steps).toEqual(['upload', 'save', `delete ${OLD_PATH}`]);
    expect(screen.getByRole('img', { name: 'Photo of Hojicha latte' })).toHaveAttribute(
      'src',
      BASE + path
    );
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('edits the credit alone, without a tick or an upload', async () => {
    open();
    await userEvent.clear(creditBox());
    await userEvent.type(creditBox(), 'New credit');
    await userEvent.click(saveButton());

    await waitFor(() => expect(router.refresh).toHaveBeenCalled());
    expect(save).toHaveBeenCalledWith({ credit: 'New credit' });
    expect(steps).toEqual(['save']);
  });

  it.each([
    ['cannot be decoded', { decodeFails: true }],
    ['cannot be encoded', { blob: null }],
  ])('uploads nothing when the photo %s', async (_, options) => {
    stubCanvas(options);
    open();
    await choose();
    await userEvent.click(tick());
    await userEvent.click(saveButton());

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(PHOTO_UNREADABLE));
    expect(steps).toEqual([]);
  });

  it('refuses a file over 20 MB', async () => {
    open();
    const big = original();
    Object.defineProperty(big, 'size', { value: 21 * 1024 * 1024 });
    await choose(big);
    await userEvent.click(tick());
    fireEvent.click(saveButton());

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(PHOTO_TOO_LARGE));
    expect(steps).toEqual([]);
  });

  it('shows a storage permission error and saves nothing', async () => {
    upload.mockResolvedValue({ error: { message: 'new row violates row-level security policy' } });
    open();
    await choose();
    await userEvent.click(tick());
    await userEvent.click(saveButton());

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('new row violates row-level security policy')
    );
    expect(steps).toEqual([]);
  });

  it('deletes the new file when the save fails, and keeps the old one', async () => {
    save.mockRejectedValue({ message: 'No such drink.' });
    open();
    await choose();
    await userEvent.click(tick());
    await userEvent.click(saveButton());

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('No such drink.'));
    expect(steps).toEqual(['upload', `delete ${upload.mock.calls[0][0]}`]);
    expect(router.refresh).not.toHaveBeenCalled();
  });

  it.each([
    ['with an error', { data: null, error: { message: 'timeout' } }, 'timeout'],
    ['by removing nothing', { data: [], error: null }, 'The file was not deleted.'],
  ])('tells the admin when the old file delete fails %s', async (_, result, reason) => {
    remove.mockResolvedValue(result);
    open();
    await choose();
    await userEvent.click(tick());
    await userEvent.click(saveButton());

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(`The old photo file could not be deleted: ${reason}`)
    );
    expect(toast.success).toHaveBeenCalledWith('Photo saved.');
    expect(router.refresh).toHaveBeenCalled();
  });

  it('removes the photo and credit, then deletes the file', async () => {
    open();
    await removePhoto();

    await waitFor(() => expect(router.refresh).toHaveBeenCalled());
    expect(save).toHaveBeenCalledWith({ photo: null, credit: '' });
    expect(steps).toEqual(['save', `delete ${OLD_PATH}`]);
    expect(creditBox()).toHaveValue('');
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it.each([
    ['another host', 'https://cdn.test/p.webp'],
    ['a tea photo in our bucket', `${BASE}${ID}/tea.jpg`],
    ['a path that climbs out', `${BASE}drinks/${ID}/../../other.jpg`],
    ['another bucket', `https://x.supabase.co/storage/v1/object/public/review-photos/a.jpg`],
  ])('never deletes %s', async (_, url) => {
    open(url);
    await removePhoto();

    await waitFor(() => expect(router.refresh).toHaveBeenCalled());
    expect(steps).toEqual(['save']);
    expect(remove).not.toHaveBeenCalled();
  });

  it('names the form after the drink, with the heading level asked for', () => {
    render(
      <PhotoUploadControl
        folder="drinks"
        entityId={ID}
        name="Hojicha latte"
        current={{ url: null, credit: null }}
        onSave={save}
        headingLevel="h5"
      />
    );
    expect(screen.getByRole('form', { name: 'Photo, Hojicha latte' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 5, name: 'Photo' })).toBeInTheDocument();
  });

  it('reports a chosen file or edited credit, and clears both', async () => {
    const onUnsavedChange = vi.fn();
    render(
      <PhotoUploadControl
        folder="drinks"
        entityId={ID}
        name="Hojicha latte"
        current={{ url: BASE + OLD_PATH, credit: 'Old credit' }}
        onSave={save}
        onUnsavedChange={onUnsavedChange}
      />
    );
    expect(onUnsavedChange).toHaveBeenLastCalledWith(false);
    expect(screen.queryByRole('button', { name: 'Clear changes' })).not.toBeInTheDocument();

    await choose();
    expect(onUnsavedChange).toHaveBeenLastCalledWith(true);
    await userEvent.click(screen.getByRole('button', { name: 'Clear changes' }));
    expect(onUnsavedChange).toHaveBeenLastCalledWith(false);
    expect((input() as HTMLInputElement).files).toHaveLength(0);
    expect(tick()).toBeDisabled();

    await userEvent.type(creditBox(), ' more');
    expect(onUnsavedChange).toHaveBeenLastCalledWith(true);
    await userEvent.click(screen.getByRole('button', { name: 'Clear changes' }));
    expect(creditBox()).toHaveValue('Old credit');
    expect(onUnsavedChange).toHaveBeenLastCalledWith(false);
  });

  it('takes newer props only while nothing is unsaved', async () => {
    const view = (url: string, credit: string) => (
      <PhotoUploadControl
        folder="drinks"
        entityId={ID}
        name="Hojicha latte"
        current={{ url, credit }}
        onSave={save}
      />
    );
    const { rerender } = render(view(BASE + OLD_PATH, 'Old credit'));

    rerender(view(`${BASE}drinks/${ID}/next.jpg`, 'Next'));
    expect(creditBox()).toHaveValue('Next');
    expect(screen.getByRole('img')).toHaveAttribute('src', `${BASE}drinks/${ID}/next.jpg`);

    await userEvent.type(creditBox(), ' typed');
    rerender(view(`${BASE}drinks/${ID}/last.jpg`, 'Last'));
    expect(creditBox()).toHaveValue('Next typed');

    await userEvent.click(screen.getByRole('button', { name: 'Clear changes' }));
    expect(creditBox()).toHaveValue('Last');
    expect(screen.getByRole('img')).toHaveAttribute('src', `${BASE}drinks/${ID}/last.jpg`);
  });

  it('keeps what it saved while the props are still the old ones', async () => {
    open();
    await userEvent.clear(creditBox());
    await userEvent.type(creditBox(), 'New credit');
    await userEvent.click(saveButton());
    await waitFor(() => expect(router.refresh).toHaveBeenCalled());
    expect(creditBox()).toHaveValue('New credit');
  });

  it('locks the credit while saving', async () => {
    let finish = () => {};
    save.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    open();
    await userEvent.click(saveButton());
    expect(creditBox()).toBeDisabled();
    finish();
    await waitFor(() => expect(creditBox()).toBeEnabled());
  });

  it('keeps focus on the photo heading after saving and removing', async () => {
    open();
    const heading = () => screen.getByRole('heading', { name: 'Photo' });
    await userEvent.click(saveButton());
    await waitFor(() => expect(heading()).toHaveFocus());

    creditBox().focus();
    await removePhoto();
    await waitFor(() => expect(router.refresh).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(heading()).toHaveFocus());
  });
});
