// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createFakeSupabase } from '../../../../test/support/fake-supabase';
import { renderWithQuery } from '../../../../test/support/render';
import type { AdminCafe, AdminDrink, CatalogueTea } from '../types';

const supabase = vi.hoisted(() => ({ current: null as unknown }));
vi.mock('@/integrations/supabase/client', () => ({ createClient: () => supabase.current }));
const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));
const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn(), message: vi.fn() }));
vi.mock('sonner', () => ({ toast }));

import { SubmissionQueue } from './submission-queue';

const CAFE = '11111111-1111-4111-8111-111111111111';
const KEEP = '22222222-2222-4222-8222-222222222222';
const DRINK = '33333333-3333-4333-8333-333333333333';
const LIVE = '44444444-4444-4444-8444-444444444444';

const cafe: AdminCafe = {
  id: CAFE,
  slug: 'kopi-hou-tiong-bahru',
  name: 'Kopi Hou',
  citySlug: 'singapore',
  area: 'Tiong Bahru',
  address: null,
  lat: null,
  lng: null,
  instagramHandle: 'kopihou',
  websiteUrl: 'https://kopihou.example',
  status: 'pending',
  createdAt: '2026-11-10T00:00:00Z',
  addedByName: 'Aiko',
};
const liveCafe: AdminCafe = { ...cafe, id: KEEP, name: 'Kurasu', status: 'approved' };
const drink: AdminDrink = {
  id: DRINK,
  cafeId: CAFE,
  cafeName: 'Kopi Hou',
  cafeSlug: cafe.slug,
  cafeStatus: 'pending',
  slug: 'hojicha-latte',
  name: 'Hojicha latte',
  base: 'hojicha',
  style: 'latte',
  serving: 'iced',
  price: 7.5,
  currency: 'SGD',
  photoUrl: null,
  photoCredit: null,
  teaProductId: null,
  status: 'pending',
  createdAt: '2026-11-10T00:00:00Z',
  addedByName: null,
};
const liveDrink: AdminDrink = {
  ...drink,
  id: LIVE,
  cafeId: KEEP,
  cafeName: 'Kurasu',
  cafeSlug: 'kurasu',
  cafeStatus: 'approved',
  slug: 'matcha-latte',
  name: 'Matcha latte',
};

const published = {
  admin_drinks: {
    data: [{ cafe_id: CAFE, slug: 'hojicha-latte', name: 'Hojicha latte' }],
    error: null,
  },
  admin_cafes: {
    data: [{ id: CAFE, slug: 'kopi-hou-new', name: 'Kopi Hou', status: 'approved' }],
    error: null,
  },
};

function setup(
  results: Parameters<typeof createFakeSupabase>[0] = {},
  props: {
    cafes?: AdminCafe[];
    drinks?: AdminDrink[];
    approvedDrinks?: AdminDrink[];
    teas?: CatalogueTea[];
  } = {}
) {
  const fake = createFakeSupabase(results);
  supabase.current = fake.client;
  const queue = (waiting: AdminDrink[]) => (
    <SubmissionQueue
      cafes={props.cafes ?? [cafe]}
      drinks={waiting}
      approvedCafes={[liveCafe]}
      approvedDrinks={props.approvedDrinks ?? []}
      teas={props.teas ?? []}
      siteUrl="https://matchoji.example"
    />
  );
  const view = renderWithQuery(queue(props.drinks ?? [drink]));
  return { ...fake, showDrinks: (waiting: AdminDrink[]) => view.rerender(queue(waiting)) };
}

const rpcArgs = (calls: ReturnType<typeof createFakeSupabase>['calls']) =>
  calls.filter((c) => c.method === 'rpc').map((c) => [c.table, c.args[0]]);

beforeEach(() => vi.clearAllMocks());

describe('SubmissionQueue', () => {
  it('lists a waiting drink under its café, with every submitted field and the café status', () => {
    setup();
    expect(screen.getByText('Café waiting for review')).toBeInTheDocument();
    expect(screen.getByText('Tiong Bahru')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '@kopihou' })).toHaveAttribute(
      'href',
      'https://www.instagram.com/kopihou/'
    );
    expect(screen.getByRole('link', { name: 'https://kopihou.example' })).toBeInTheDocument();
    const under = screen.getByRole('list', { name: 'Drinks waiting at Kopi Hou' });
    expect(within(under).getByText('$7.50')).toBeInTheDocument();
    expect(within(under).getByText('Iced')).toBeInTheDocument();
    // Approving it alone would only be refused.
    expect(
      within(under).queryByRole('button', { name: 'Approve Hojicha latte' })
    ).not.toBeInTheDocument();
    expect(
      within(under).getByRole('button', { name: 'Reject Hojicha latte…' })
    ).toBeInTheDocument();
  });

  it('approves the café with the drinks shown, then offers both pages by their fresh slugs', async () => {
    const { calls } = setup({
      'rpc:approve_cafe_with_drinks': { data: null, error: null },
      ...published,
    });
    const copy = vi.fn(async () => undefined);
    const user = userEvent.setup();
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: copy } });

    await user.click(screen.getByRole('button', { name: 'Approve Kopi Hou and 1 drink' }));

    expect(await screen.findByRole('link', { name: 'View page, Kopi Hou' })).toHaveAttribute(
      'href',
      '/cafes/kopi-hou-new'
    );
    expect(screen.getByRole('link', { name: 'View page, Hojicha latte' })).toHaveAttribute(
      'href',
      '/cafes/kopi-hou-new/hojicha-latte'
    );
    expect(rpcArgs(calls)).toEqual([
      ['rpc:approve_cafe_with_drinks', { cafe: CAFE, drink_ids: [DRINK] }],
    ]);
    await user.click(screen.getByRole('button', { name: 'Copy link, Kopi Hou' }));
    expect(copy).toHaveBeenCalledWith('https://matchoji.example/c/kopi-hou-new');
  });

  it('reports a refused combined approval and offers no link', async () => {
    setup({
      'rpc:approve_cafe_with_drinks': { data: null, error: { message: 'No longer waiting.' } },
    });
    await userEvent.click(screen.getByRole('button', { name: 'Approve Kopi Hou and 1 drink' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('No longer waiting.'));
    expect(screen.queryByText('Just approved')).not.toBeInTheDocument();
    expect(router.refresh).not.toHaveBeenCalled();
  });

  it('says the approval stood when its link cannot be read', async () => {
    setup({
      'rpc:approve_cafe_with_drinks': { data: null, error: null },
      admin_cafes: { data: null, error: { message: 'timeout' } },
      admin_drinks: { data: null, error: { message: 'timeout' } },
    });
    await userEvent.click(screen.getByRole('button', { name: 'Approve Kopi Hou and 1 drink' }));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'Approved, but the link did not load. Copy it from the edit forms below.'
      )
    );
    expect(router.refresh).toHaveBeenCalled();
  });

  it('rejects a café with a reason, saying its drinks go too', async () => {
    const { calls } = setup({ 'rpc:review_cafe': { data: null, error: null } });
    expect(screen.getByText(/also rejects its 1 drink/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Reject…' }));
    await userEvent.type(screen.getByLabelText('Reason for rejecting Kopi Hou'), 'Closed down');
    await userEvent.click(screen.getByRole('button', { name: 'Reject Kopi Hou' }));
    await waitFor(() => expect(router.refresh).toHaveBeenCalled());
    expect(rpcArgs(calls)).toEqual([
      ['rpc:review_cafe', { cafe: CAFE, decision: 'rejected', note: 'Closed down' }],
    ]);
  });

  it('approves a drink singly at a listed café', async () => {
    const { calls } = setup(
      {
        'rpc:review_drink': { data: null, error: null },
        admin_drinks: {
          data: [{ cafe_id: KEEP, slug: 'matcha-latte', name: 'Matcha latte' }],
          error: null,
        },
        admin_cafes: {
          data: [{ id: KEEP, slug: 'kurasu', name: 'Kurasu', status: 'approved' }],
          error: null,
        },
      },
      { cafes: [], drinks: [liveDrink] }
    );
    expect(screen.getByText('Café listed')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Approve Matcha latte' }));
    expect(await screen.findByRole('link', { name: 'View page, Matcha latte' })).toHaveAttribute(
      'href',
      '/cafes/kurasu/matcha-latte'
    );
    expect(rpcArgs(calls)).toEqual([
      ['rpc:review_drink', { drink: LIVE, decision: 'approved', note: undefined }],
    ]);
  });

  it('edits a waiting café before approving, city included', async () => {
    const { calls } = setup({ 'rpc:update_cafe': { data: null, error: null } });
    await userEvent.click(screen.getByRole('button', { name: 'Edit Kopi Hou' }));
    // Nothing can be approved over unsaved edits.
    expect(screen.queryByRole('button', { name: /^Approve/ })).not.toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('City'), 'johor-bahru');
    await userEvent.click(screen.getByRole('button', { name: 'Save café' }));
    await waitFor(() => expect(router.refresh).toHaveBeenCalled());
    expect(rpcArgs(calls)).toEqual([
      ['rpc:update_cafe', { cafe: CAFE, fields: { city_slug: 'johor-bahru' } }],
    ]);
  });

  it('edits a waiting drink before approving', async () => {
    const { calls } = setup({ 'rpc:update_drink': { data: null, error: null } });
    await userEvent.click(screen.getByRole('button', { name: 'Edit Hojicha latte' }));
    await userEvent.clear(screen.getByLabelText('Price'));
    await userEvent.selectOptions(screen.getByLabelText('Serving'), 'both');
    await userEvent.click(screen.getByRole('button', { name: 'Save drink' }));
    await waitFor(() => expect(router.refresh).toHaveBeenCalled());
    expect(rpcArgs(calls)).toEqual([
      ['rpc:update_drink', { drink: DRINK, fields: { serving: 'both', price: '' } }],
    ]);
  });

  it('merges a café into an approved one', async () => {
    const { calls } = setup({ 'rpc:merge_cafe': { data: null, error: null } });
    await userEvent.click(screen.getByRole('combobox', { name: 'Café that Kopi Hou duplicates' }));
    await userEvent.click(await screen.findByRole('option', { name: /Kurasu/ }));
    await userEvent.click(screen.getAllByRole('button', { name: 'Merge' })[0]);
    await waitFor(() => expect(router.refresh).toHaveBeenCalled());
    expect(rpcArgs(calls)).toEqual([['rpc:merge_cafe', { duplicate: CAFE, keep: KEEP }]]);
  });

  const combined = () => screen.getByRole('button', { name: 'Approve Kopi Hou and 1 drink' });
  const cafeOnly = () => screen.getByRole('button', { name: 'Approve café only' });
  const why = 'Save or close the open editor before approving this café.';

  const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));
  const expectBlocked = () => {
    for (const button of [combined(), cafeOnly()]) {
      expect(button).toBeDisabled();
      expect(button).toHaveAccessibleDescription(why);
    }
  };
  const expectOpen = () => {
    expect(combined()).toBeEnabled();
    expect(cafeOnly()).toBeEnabled();
    expect(screen.queryByText(why)).not.toBeInTheDocument();
  };
  const other: AdminDrink = { ...drink, id: LIVE, name: 'Matcha latte' };

  it('keeps the empty status region in the accessibility tree', () => {
    setup();
    const region = screen.getByRole('status');
    expect(region).toBeEmptyDOMElement();
    // jsdom applies no CSS, so the classes are what can show a display:none.
    expect(region.className.split(' ')).not.toContain('empty:hidden');
    expect(region).toHaveClass('empty:sr-only');
  });

  it('approves nothing in the group while a drink is being edited, and says why', async () => {
    setup();
    const region = screen.getByRole('status');
    await press('Edit Hojicha latte');
    expectBlocked();
    expect(region).toHaveTextContent(why);
    expect(screen.queryByRole('button', { name: 'Approve Hojicha latte' })).not.toBeInTheDocument();

    await press('Close editing Hojicha latte');
    expectOpen();
  });

  it('allows approval again once the edited drink is saved', async () => {
    setup({ 'rpc:update_drink': { data: null, error: null } });
    await press('Edit Hojicha latte');
    await userEvent.selectOptions(screen.getByLabelText('Serving'), 'both');
    await press('Save drink');
    await waitFor(() => expect(router.refresh).toHaveBeenCalled());
    expectOpen();
  });

  it('says why while the café is edited, and allows approval once it is closed', async () => {
    setup();
    await press('Edit Kopi Hou');
    expect(screen.getByText(why)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Approve/ })).not.toBeInTheDocument();
    await press('Close editing Kopi Hou');
    expectOpen();
  });

  it('allows approval again once the edited café is saved', async () => {
    setup({ 'rpc:update_cafe': { data: null, error: null } });
    await press('Edit Kopi Hou');
    await userEvent.selectOptions(screen.getByLabelText('City'), 'johor-bahru');
    await press('Save café');
    await waitFor(() => expect(router.refresh).toHaveBeenCalled());
    expectOpen();
  });

  it('drops the block when the edited drink leaves the group', async () => {
    const { showDrinks } = setup({}, { drinks: [drink, other] });
    await press('Edit Hojicha latte');
    expect(screen.getByRole('button', { name: /and 2 drinks/ })).toBeDisabled();
    expect(cafeOnly()).toBeDisabled();
    // As after a refresh that found it rejected or merged elsewhere.
    showDrinks([other]);
    expect(screen.getByRole('button', { name: 'Approve Kopi Hou and 1 drink' })).toBeEnabled();
    expect(cafeOnly()).toBeEnabled();
  });

  it('cannot approve a drink on its own while it is being edited', async () => {
    setup({}, { cafes: [], drinks: [liveDrink] });
    await press('Edit Matcha latte');
    expect(screen.queryByRole('button', { name: 'Approve Matcha latte' })).not.toBeInTheDocument();
    await press('Close editing Matcha latte');
    expect(screen.getByRole('button', { name: 'Approve Matcha latte' })).toBeEnabled();
  });

  it('shows the address, coordinates, photo, credit and tea', () => {
    const tea: CatalogueTea = {
      id: KEEP,
      name: 'Kyoto Hojicha',
      brand: 'Farm',
      category: 'hojicha',
      imageUrl: null,
      imageCredit: null,
      shopUrl: null,
    };
    setup(
      {},
      {
        cafes: [{ ...cafe, address: '78 Yong Siak St', lat: 1.2801, lng: 103.8009 }],
        drinks: [
          {
            ...drink,
            photoUrl: 'https://cdn.test/p.webp',
            photoCredit: 'Aiko Tan',
            teaProductId: tea.id,
          },
        ],
        teas: [tea],
      }
    );
    expect(screen.getByText('78 Yong Siak St')).toBeInTheDocument();
    expect(screen.getByText('1.2801, 103.8009')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Aiko Tan' })).toHaveAttribute(
      'href',
      'https://cdn.test/p.webp'
    );
    expect(screen.getByText('Kyoto Hojicha')).toBeInTheDocument();
  });

  it('merges a drink into one at the same café only', async () => {
    const same = {
      ...liveDrink,
      id: DRINK,
      name: 'Matcha latte, hot',
      status: 'approved' as const,
    };
    const elsewhere = { ...same, id: CAFE, cafeId: CAFE, name: 'Elsewhere latte' };
    const { calls } = setup(
      { 'rpc:merge_drink': { data: null, error: null } },
      { cafes: [], drinks: [liveDrink], approvedDrinks: [same, elsewhere] }
    );
    await userEvent.click(
      screen.getByRole('combobox', { name: 'Drink that Matcha latte duplicates' })
    );
    expect(screen.queryByRole('option', { name: /Elsewhere/ })).not.toBeInTheDocument();
    await userEvent.click(await screen.findByRole('option', { name: /Matcha latte, hot/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Merge' }));
    await waitFor(() => expect(router.refresh).toHaveBeenCalled());
    expect(rpcArgs(calls)).toEqual([['rpc:merge_drink', { duplicate: LIVE, keep: DRINK }]]);
  });

  it('keeps the buttons 44px tall', () => {
    setup();
    for (const button of screen.getAllByRole('button')) {
      expect(button.className).toMatch(/min-h-11|h-11/);
    }
  });

  it('says so when nothing is waiting', () => {
    setup({}, { cafes: [], drinks: [] });
    expect(screen.getByText('Nothing to review.')).toBeInTheDocument();
  });
});
