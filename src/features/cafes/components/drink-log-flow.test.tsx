// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createFakeBrowserClient, makeSession } from '../../../../test/support/fake-browser-client';
import { renderWithQuery } from '../../../../test/support/render';

const supabase = vi.hoisted(() => ({ current: null as unknown }));
vi.mock('@/integrations/supabase/client', () => ({ createClient: () => supabase.current }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
  usePathname: () => '/',
}));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }));
vi.mock('sonner', () => ({ toast }));

import { Dialog, DialogContent } from '@/components/ui/dialog';
import { SignInPromptProvider } from '@/features/auth';

import DrinkLogFlow from './drink-log-flow';

const CAFE_ID = '11111111-1111-4111-8111-111111111111';
const CAFE_ROW = {
  id: CAFE_ID,
  slug: 'kissa',
  name: 'Kissa',
  city_slug: 'singapore',
  area: null,
  address: null,
  lat: null,
  lng: null,
  instagram_handle: null,
  website_url: null,
  status: 'pending',
};
const DRINK_ROW = {
  id: 'd1',
  cafe_id: CAFE_ID,
  slug: 'hojicha-latte',
  name: 'Hojicha latte',
  base: 'hojicha',
  style: 'latte',
  serving: 'hot',
  price: null,
  currency: 'SGD',
  photo_url: null,
  photo_credit: null,
  tea_product_id: null,
  status: 'pending',
};

const DRINK = {
  id: 'd1',
  cafeId: CAFE_ID,
  slug: 'hojicha-latte',
  name: 'Hojicha latte',
  base: 'hojicha' as const,
  status: 'approved' as const,
  cafe: { slug: 'kissa', name: 'Kissa', area: null, citySlug: 'singapore' },
};
const CAFE = { id: CAFE_ID, slug: 'kissa', name: 'Kissa', status: 'approved' as const };

async function rate() {
  await userEvent.click(await screen.findByRole('radio', { name: '5 stars' }));
  await userEvent.click(screen.getByRole('button', { name: 'Save rating' }));
}

function setup(
  results: NonNullable<Parameters<typeof createFakeBrowserClient>[0]>['results'],
  props: Partial<Parameters<typeof DrinkLogFlow>[0]> = {},
  session: ReturnType<typeof makeSession> | null = makeSession()
) {
  const onDone = vi.fn();
  const fake = createFakeBrowserClient({
    session,
    results: { public_profiles: { data: { is_trusted_taster: false }, error: null }, ...results },
  });
  supabase.current = fake.client;
  renderWithQuery(
    <SignInPromptProvider>
      <Dialog open>
        <DialogContent>
          <DrinkLogFlow onDone={onDone} {...props} />
        </DialogContent>
      </Dialog>
    </SignInPromptProvider>
  );
  return { ...fake, onDone };
}

async function pick(dialog: HTMLElement, label: string, option: string) {
  await userEvent.click(within(dialog).getByRole('combobox', { name: label }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('DrinkLogFlow', () => {
  it('lets user add a new café and carries on to its drinks', async () => {
    const { calls } = setup({
      cafes: [
        { data: [], error: null },
        { data: [], error: null },
        { data: CAFE_ROW, error: null },
        // Last, so the refetch that follows the insert reads a list, not the inserted row.
        { data: [], error: null },
      ],
      drinks: { data: [], error: null },
    });

    await userEvent.click(await screen.findByRole('combobox', { name: 'Search cafés' }));
    await userEvent.paste('Kissa');
    await userEvent.click(await screen.findByRole('button', { name: 'Add this café' }));

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByLabelText('Café name')).toHaveValue('Kissa');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add café' }));
    await waitFor(() =>
      expect(
        calls.find((c) => c.table === 'cafes' && c.method === 'insert')?.args[0]
      ).toMatchObject({
        name: 'Kissa',
        city_slug: 'singapore',
      })
    );

    expect(await within(dialog).findByLabelText('Drink name')).toBeInTheDocument();
  });

  it('adds a café, adds its drink and rates it in one pass, then says it is being checked', async () => {
    const { calls } = setup({
      cafes: [
        { data: [], error: null },
        { data: [], error: null },
        { data: CAFE_ROW, error: null },
        // Last, so the refetch that follows the insert reads a list, not the inserted row.
        { data: [], error: null },
      ],
      drinks: [
        { data: [], error: null },
        { data: DRINK_ROW, error: null },
        { data: [], error: null },
      ],
      reviews: { data: null, error: null },
    });
    const dialog = screen.getByRole('dialog');

    await userEvent.click(await screen.findByRole('combobox', { name: 'Search cafés' }));
    await userEvent.paste('Kissa');
    await userEvent.click(await screen.findByRole('button', { name: 'Add this café' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add café' }));
    await userEvent.type(await within(dialog).findByLabelText('Drink name'), 'Hojicha latte');
    await pick(dialog, 'Tea', 'Hojicha');
    await pick(dialog, 'Style', 'Latte');
    await pick(dialog, 'Served', 'Hot');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add drink' }));
    await rate();

    expect(
      await screen.findByText(/café and the drink are being checked.*notify you here/)
    ).toBeInTheDocument();
    expect(calls.filter((c) => c.method === 'insert').map((c) => c.table)).toEqual([
      'cafes',
      'drinks',
      'reviews',
    ]);
  });

  it('lets a signed-out person pick the café and drink, then asks to sign in', async () => {
    window.history.replaceState(null, '', '/cafes');
    const { auth } = setup(
      {
        cafes: [
          { data: [{ ...CAFE_ROW, status: 'approved' }], error: null },
          { data: [], error: null },
        ],
        drinks: { data: [{ ...DRINK_ROW, status: 'approved' }], error: null },
      },
      {},
      null
    );

    await userEvent.click(await screen.findByRole('combobox', { name: 'Search cafés' }));
    await userEvent.paste('Ki');
    await userEvent.click(await screen.findByRole('option', { name: /Kissa/ }));
    await userEvent.click(await screen.findByRole('option', { name: /Hojicha latte/ }));

    expect(screen.queryByRole('radio', { name: '5 stars' })).not.toBeInTheDocument();
    await userEvent.click(await screen.findByRole('button', { name: 'Sign in to rate' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Continue with Google' }));
    const callback = new URL(auth.signInWithOAuth.mock.calls[0]![0].options.redirectTo);
    expect(callback.searchParams.get('next')).toBe(
      '/cafes?log=drink&logCafe=kissa&logDrink=hojicha-latte'
    );
    window.history.replaceState(null, '', '/');
  });

  it.each([
    ['Add this café', {}, '/?log=add-cafe&logName=Kissa'],
    ['Add a drink', { initialCafe: CAFE }, '/?log=drink&logCafe=kissa'],
  ])('asks for sign-in before "%s"', async (button, props, next) => {
    const { auth } = setup(
      { cafes: { data: [], error: null }, drinks: { data: [], error: null } },
      props,
      null
    );

    if (button === 'Add this café') {
      await userEvent.click(await screen.findByRole('combobox', { name: 'Search cafés' }));
      await userEvent.paste('Kissa');
    }
    await userEvent.click(await screen.findByRole('button', { name: button }));
    await userEvent.click(await screen.findByRole('button', { name: 'Continue with Google' }));

    const callback = new URL(auth.signInWithOAuth.mock.calls[0]![0].options.redirectTo);
    expect(callback.searchParams.get('next')).toBe(next);
  });

  it('lets user add a new drink then rate it', async () => {
    const { calls, onDone } = setup(
      {
        // The menu is read twice before the insert: once signed out, again once the session loads.
        drinks: [
          { data: [], error: null },
          { data: [], error: null },
          { data: DRINK_ROW, error: null },
          // Last, so the refetch that follows the insert reads a list, not the inserted row.
          { data: [], error: null },
        ],
        reviews: { data: null, error: null },
      },
      { initialCafe: { ...CAFE, status: 'pending' } }
    );
    const dialog = screen.getByRole('dialog');

    await userEvent.click(await screen.findByRole('button', { name: 'Add a drink' }));
    await userEvent.type(within(dialog).getByLabelText('Drink name'), 'Hojicha latte');
    await pick(dialog, 'Tea', 'Hojicha');
    await pick(dialog, 'Style', 'Latte');
    await pick(dialog, 'Served', 'Hot');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add drink' }));
    await waitFor(() =>
      expect(
        calls.find((c) => c.table === 'drinks' && c.method === 'insert')?.args[0]
      ).toMatchObject({
        cafe_id: CAFE_ID,
        name: 'Hojicha latte',
        base: 'hojicha',
      })
    );

    expect(await screen.findByRole('heading', { name: 'Rate Hojicha latte' })).toBeInTheDocument();
    await userEvent.click(await screen.findByRole('radio', { name: '5 stars' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save rating' }));

    expect(await screen.findByRole('heading', { name: 'Rating saved' })).toBeInTheDocument();
    expect(onDone).not.toHaveBeenCalled();
    const insert = calls.find((c) => c.table === 'reviews' && c.method === 'insert');
    expect(insert?.args[0]).toMatchObject({ drink_id: 'd1', stars: 5 });
    expect(insert?.args[0]).not.toHaveProperty('product_id');
  });

  it('picks an existing café and drink, marking pending ones', async () => {
    setup({
      cafes: [
        { data: [CAFE_ROW], error: null },
        { data: [], error: null },
      ],
      drinks: { data: [DRINK_ROW], error: null },
    });

    await userEvent.click(await screen.findByRole('combobox', { name: 'Search cafés' }));
    await userEvent.paste('Ki');
    await userEvent.click(await screen.findByRole('option', { name: /Kissa.*awaiting review/ }));
    await userEvent.click(await screen.findByRole('option', { name: /Hojicha latte/ }));

    expect(await screen.findByRole('heading', { name: 'Rate Hojicha latte' })).toBeInTheDocument();
  });

  it('starts at rating when given a drink', async () => {
    setup({}, { initialDrink: DRINK });

    expect(await screen.findByRole('heading', { name: 'Rate Hojicha latte' })).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Search cafés' })).not.toBeInTheDocument();
  });

  it('moves focus to the new step heading', async () => {
    setup({ cafes: { data: [], error: null } });

    await userEvent.click(await screen.findByRole('combobox', { name: 'Search cafés' }));
    await userEvent.paste('Kissa');
    await userEvent.click(await screen.findByRole('button', { name: 'Add this café' }));

    expect(await screen.findByRole('heading', { name: 'Rate a drink' })).toHaveFocus();
  });

  it('offers a retry instead of the community form when the taster lookup fails', async () => {
    setup(
      {
        public_profiles: [
          { data: null, error: { code: 'x' } },
          { data: null, error: { code: 'x' } },
        ],
      },
      { initialDrink: DRINK }
    );

    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: '5 stars' })).not.toBeInTheDocument();
  });

  it('tells the person when they have too many items waiting for review', async () => {
    setup({
      cafes: [
        { data: [], error: null },
        { data: [], error: null },
        {
          data: null,
          error: { code: 'P0001', message: 'You have too many cafés waiting for review.' },
        },
      ],
    });

    await userEvent.click(await screen.findByRole('combobox', { name: 'Search cafés' }));
    await userEvent.paste('Kissa');
    await userEvent.click(await screen.findByRole('button', { name: 'Add this café' }));
    await userEvent.click(screen.getByRole('button', { name: 'Add café' }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "You have too many cafés waiting for review. Try again once they're approved."
      )
    );
  });

  it('starts at the drink step of a given café, and Back changes the café', async () => {
    setup({ drinks: { data: [DRINK_ROW], error: null } }, { initialCafe: CAFE });

    expect(await screen.findByRole('combobox', { name: 'Search drinks' })).toBeInTheDocument();
    expect(screen.getByText('What did you have at Kissa?')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));

    expect(screen.getByRole('combobox', { name: 'Search cafés' })).toBeInTheDocument();
  });

  it('goes back from rating to change the drink', async () => {
    setup({ drinks: { data: [DRINK_ROW], error: null } }, { initialDrink: DRINK });

    await userEvent.click(await screen.findByRole('button', { name: 'Back' }));

    expect(screen.getByRole('combobox', { name: 'Search drinks' })).toBeInTheDocument();
  });

  it('offers the tea flow only when the caller has one, as a secondary option', async () => {
    const onBrewedAtHome = vi.fn();
    setup({}, { onBrewedAtHome });

    await userEvent.click(await screen.findByRole('button', { name: /brewed a tea at home/i }));

    expect(onBrewedAtHome).toHaveBeenCalled();
  });

  it('confirms a saved rating with a link to the drink, then rates another at the same café', async () => {
    const { onDone } = setup(
      { reviews: { data: null, error: null }, drinks: { data: [], error: null } },
      { initialDrink: DRINK }
    );

    await rate();

    expect(await screen.findByRole('heading', { name: 'Rating saved' })).toHaveFocus();
    const link = screen.getByRole('link', { name: 'See the drink' });
    expect(link).toHaveAttribute('href', '/cafes/kissa/hojicha-latte');
    expect(screen.queryByText(/being checked/i)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Rate another here' }));
    expect(screen.getByRole('combobox', { name: 'Search drinks' })).toBeInTheDocument();
    expect(screen.getByText('What did you have at Kissa?')).toBeInTheDocument();
    expect(onDone).not.toHaveBeenCalled();
  });

  it('closes when the drink link is followed', async () => {
    const { onDone } = setup({ reviews: { data: null, error: null } }, { initialDrink: DRINK });

    await rate();
    await userEvent.click(await screen.findByRole('link', { name: 'See the drink' }));

    expect(onDone).toHaveBeenCalled();
  });

  it.each([
    ['drink', { initialDrink: { ...DRINK, status: 'pending' as const } }, /drink is being checked/],
  ])('says the %s is being checked', async (_kind, props, note) => {
    setup({ reviews: { data: null, error: null } }, props);

    await rate();

    expect(await screen.findByText(note)).toBeInTheDocument();
  });

  it('says the café is being checked', async () => {
    setup(
      {
        drinks: { data: [{ ...DRINK_ROW, status: 'approved' }], error: null },
        reviews: { data: null, error: null },
      },
      { initialCafe: { ...CAFE, status: 'pending' } }
    );

    await userEvent.click(await screen.findByRole('option', { name: /Hojicha latte/ }));
    await rate();

    expect(await screen.findByText(/café is being checked/)).toBeInTheDocument();
  });

  it('cannot go back while the rating is saving', async () => {
    let finish: (value: { data: null; error: null }) => void = () => {};
    const saving = new Promise<{ data: null; error: null }>((resolve) => (finish = resolve));
    setup({ reviews: saving }, { initialDrink: DRINK });

    await rate();

    await waitFor(() => expect(screen.getByRole('button', { name: 'Back' })).toBeDisabled());
    finish({ data: null, error: null });
    expect(await screen.findByRole('heading', { name: 'Rating saved' })).toBeInTheDocument();
  });

  it('mentions a pending café when rating a pending drink from its own page', async () => {
    setup(
      { cafes: { data: CAFE_ROW, error: null }, reviews: { data: null, error: null } },
      { initialDrink: { ...DRINK, status: 'pending' } }
    );
    await rate();

    expect(await screen.findByText(/café and the drink are being checked/)).toBeInTheDocument();
  });

  it('shares the drink page through the device share sheet', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    setup({ reviews: { data: null, error: null } }, { initialDrink: DRINK });

    await rate();
    await userEvent.click(await screen.findByRole('button', { name: 'Share' }));

    expect(share).toHaveBeenCalledWith({
      title: 'Hojicha latte at Kissa',
      url: `${window.location.origin}/cafes/kissa/hojicha-latte`,
    });
    expect(screen.queryByText('Link copied')).not.toBeInTheDocument();
    Reflect.deleteProperty(navigator, 'share');
  });

  it('copies the link and announces it where there is no share sheet', async () => {
    setup({ reviews: { data: null, error: null } }, { initialDrink: DRINK });

    await rate();
    const button = await screen.findByRole('button', { name: 'Share' });
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    fireEvent.click(button);

    expect(await screen.findByText('Link copied')).toHaveAttribute('role', 'status');
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/cafes/kissa/hojicha-latte`);
  });

  it.each([
    ['café', { initialCafe: { ...CAFE, status: 'pending' as const } }, 'approved'],
    ['drink', { initialCafe: CAFE }, 'pending'],
  ])('offers no share link while the %s is being checked', async (_kind, props, status) => {
    setup(
      {
        drinks: { data: [{ ...DRINK_ROW, status }], error: null },
        reviews: { data: null, error: null },
      },
      props
    );

    await userEvent.click(await screen.findByRole('option', { name: /Hojicha latte/ }));
    await rate();

    expect(await screen.findByRole('link', { name: 'See the drink' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Share' })).not.toBeInTheDocument();
  });

  it('offers a share link for an approved drink at an approved café', async () => {
    setup(
      {
        drinks: { data: [{ ...DRINK_ROW, status: 'approved' }], error: null },
        reviews: { data: null, error: null },
      },
      { initialCafe: CAFE }
    );

    await userEvent.click(await screen.findByRole('option', { name: /Hojicha latte/ }));
    await rate();

    expect(await screen.findByRole('button', { name: 'Share' })).toBeInTheDocument();
  });

  it.each([
    ['AbortError', 0],
    ['NotAllowedError', 1],
  ])('after a share that fails with %s, copies the link %i times', async (name, copies) => {
    const share = vi.fn().mockRejectedValue(new DOMException('no', name));
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    setup({ reviews: { data: null, error: null } }, { initialDrink: DRINK });

    await rate();
    const button = await screen.findByRole('button', { name: 'Share' });
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    await act(async () => {
      fireEvent.click(button);
    });

    expect(writeText).toHaveBeenCalledTimes(copies);
    expect(screen.queryAllByText('Link copied')).toHaveLength(copies);
    Reflect.deleteProperty(navigator, 'share');
  });
});
