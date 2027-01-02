// @vitest-environment jsdom
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { stubCanvas } from '../../../../test/support/canvas';
import { createFakeBrowserClient, makeSession } from '../../../../test/support/fake-browser-client';
import { renderWithQuery } from '../../../../test/support/render';

const supabase = vi.hoisted(() => ({ current: null as unknown }));
vi.mock('@/integrations/supabase/client', () => ({ createClient: () => supabase.current }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
  usePathname: () => '/',
}));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('sonner', () => ({ toast }));

import { localToday, type Review } from '@/features/reviews';
import { PHOTO_MAX_BYTES, PHOTO_TOO_LARGE, PHOTO_UNREADABLE } from '@/lib/images';

import { DrinkReviewForm } from './drink-review-form';

const DRINK = { id: 'd1', name: 'Hojicha latte', base: 'hojicha' as const };
const REVIEW: Review = {
  id: 'r1',
  productId: null,
  drinkId: 'd1',
  reviewerName: 'Mei',
  authorId: 'u1',
  stars: 4,
  notes: null,
  photoUrl: null,
  createdAt: '2026-01-02T00:00:00Z',
  flavorNotes: [],
  profile: {},
  prep: {} as Review['prep'],
  tastedOn: '2026-01-02',
  edition: { harvestYear: null, flush: null },
  byTrustedTaster: false,
  instagramUrl: null,
  disclosure: 'none',
  teaStrength: null,
  roast: null,
};

function setup(isTaster: boolean, session: ReturnType<typeof makeSession> | null = makeSession()) {
  const fake = createFakeBrowserClient({
    session,
    results: { reviews: { data: null, error: null } },
  });
  supabase.current = fake.client;
  renderWithQuery(<DrinkReviewForm drink={DRINK} isTaster={isTaster} />);
  return fake;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('DrinkReviewForm', () => {
  it('asks a trusted taster for the post link and disclosure, with none preselected', async () => {
    const { calls } = setup(true);

    expect(screen.getAllByRole('radio', { name: /drink|Invited|Paid|No —/ })).toHaveLength(4);
    for (const radio of screen.getAllByRole('radio', { name: /Gifted|Invited|Paid|No —/ })) {
      expect(radio).not.toBeChecked();
    }

    await userEvent.click(screen.getByRole('radio', { name: '4 stars' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save rating' }));

    expect(await screen.findByText('Add the link to your Instagram post')).toBeInTheDocument();
    expect(screen.getByText('Say whether this was gifted, paid or invited')).toBeInTheDocument();
    expect(calls.some((c) => c.table === 'reviews' && c.method === 'insert')).toBe(false);

    await userEvent.type(
      screen.getByLabelText('Post or reel link'),
      'https://www.instagram.com/p/abc123/'
    );
    await userEvent.click(screen.getByRole('radio', { name: 'Gifted drink' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save rating' }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Rating saved.'));
    expect(calls.find((c) => c.method === 'insert')?.args[0]).toMatchObject({
      drink_id: 'd1',
      instagram_url: 'https://www.instagram.com/p/abc123/',
      disclosure: 'gifted',
    });
  });

  it('names the disclosure group by its visible question', () => {
    setup(true);

    expect(
      screen.getByRole('group', { name: 'Was this drink gifted, paid or invited?' })
    ).toBeInTheDocument();
  });

  it('shows community members no Instagram or disclosure fields', async () => {
    const { calls } = setup(false);

    expect(screen.queryByLabelText('Post or reel link')).not.toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: 'Gifted drink' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: '3 stars' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save rating' }));

    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    expect(calls.find((c) => c.method === 'insert')?.args[0]).toMatchObject({
      instagram_url: null,
      disclosure: 'none',
    });
  });

  it('offers roast for hojicha only', async () => {
    setup(false);
    await userEvent.click(screen.getByRole('button', { name: 'Add taste details' }));
    expect(screen.getByRole('radio', { name: 'Roast 3 of 5' })).toBeInTheDocument();
  });

  it.each([
    ['cannot be read', { decodeFails: true }, 1, PHOTO_UNREADABLE, undefined],
    ['is too large', {}, PHOTO_MAX_BYTES + 1, PHOTO_TOO_LARGE, undefined],
    ['cannot be read on an edit', { decodeFails: true }, 1, PHOTO_UNREADABLE, REVIEW],
  ])(
    'saves nothing and keeps the form when the photo %s',
    async (_, canvas, size, message, review) => {
      stubCanvas(canvas);
      const fake = createFakeBrowserClient({ session: makeSession() });
      supabase.current = fake.client;
      renderWithQuery(<DrinkReviewForm drink={DRINK} isTaster={false} review={review} />);
      const file = new File(['x'], 'cup.jpg', { type: 'image/jpeg' });
      Object.defineProperty(file, 'size', { value: size });
      if (!review) await userEvent.click(screen.getByRole('radio', { name: '4 stars' }));
      await userEvent.type(screen.getByLabelText('Tasting notes (optional)'), 'Nutty');
      await userEvent.upload(screen.getByLabelText('Photo (optional)'), file);
      await userEvent.click(screen.getByRole('button', { name: /^Save/ }));

      await waitFor(() => expect(toast.error).toHaveBeenCalledWith(message));
      expect(fake.upload).not.toHaveBeenCalled();
      expect(fake.calls.some((c) => c.method === 'insert' || c.method === 'update')).toBe(false);
      expect(screen.getByLabelText('Tasting notes (optional)')).toHaveValue('Nutty');
      expect(screen.getByText('cup.jpg')).toBeInTheDocument();
    }
  );

  it('keeps the answers and says so when saving fails', async () => {
    const fake = createFakeBrowserClient({
      session: makeSession(),
      results: { reviews: { data: null, error: new Error('boom') } },
    });
    supabase.current = fake.client;
    renderWithQuery(<DrinkReviewForm drink={DRINK} isTaster={false} />);

    await userEvent.click(screen.getByRole('radio', { name: '3 stars' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save rating' }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'Could not save that rating. Your answers are still here — try again.'
      )
    );
    expect(screen.getByRole('radio', { name: '3 stars' })).toBeChecked();
  });

  it('saves a community rating with stars only', async () => {
    const { calls } = setup(false);

    await userEvent.click(screen.getByRole('radio', { name: '3 stars' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save rating' }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Rating saved.'));
    expect(calls.find((c) => c.method === 'insert')?.args[0]).toMatchObject({
      stars: 3,
      tasted_on: localToday(),
      notes: null,
      photo_url: null,
    });
  });

  it('keeps the date and taste details behind "Add taste details" for a community member', async () => {
    setup(false);
    const toggle = screen.getByRole('button', { name: 'Add taste details' });

    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByLabelText('Tasted on')).not.toBeVisible();
    await userEvent.click(toggle);

    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByLabelText('Tasted on')).toBeVisible();
  });

  it('shows a taster the date and post fields without opening the details', () => {
    setup(true);

    expect(screen.getByLabelText('Tasted on')).toBeVisible();
    expect(screen.getByLabelText('Post or reel link')).toBeVisible();
    expect(screen.getByRole('radio', { name: 'Gifted drink' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Add taste details' })).toHaveAttribute(
      'aria-expanded',
      'false'
    );
  });

  it('opens the details and focuses the field when a hidden one has an error', async () => {
    const { calls } = setup(false);

    await userEvent.click(screen.getByRole('radio', { name: '3 stars' }));
    fireEvent.change(screen.getByLabelText('Tasted on'), { target: { value: '2999-01-01' } });
    await userEvent.click(screen.getByRole('button', { name: 'Save rating' }));

    expect(await screen.findByText('That date is in the future')).toBeVisible();
    expect(screen.getByLabelText('Tasted on')).toHaveFocus();
    expect(calls.some((c) => c.method === 'insert')).toBe(false);
  });

  it.each([
    [{ sweetness: 4 }, 'true'],
    [{}, 'false'],
  ])('opens an edit on its taste details only if it has some (%o)', (profile, expanded) => {
    supabase.current = createFakeBrowserClient({ session: makeSession(), results: {} }).client;
    renderWithQuery(
      <DrinkReviewForm drink={DRINK} isTaster={false} review={{ ...REVIEW, profile }} />
    );

    expect(screen.getByRole('button', { name: 'Add taste details' })).toHaveAttribute(
      'aria-expanded',
      expanded
    );
  });
});
