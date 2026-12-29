// @vitest-environment jsdom
import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { createFakeBrowserClient, makeSession } from '../../../../test/support/fake-browser-client';
import { renderWithQuery } from '../../../../test/support/render';

const supabase = vi.hoisted(() => ({ current: null as unknown }));
const saves = vi.hoisted(() => new Map<string, () => void>());
vi.mock('@/integrations/supabase/client', () => ({ createClient: () => supabase.current }));
// A form that never reports it is saving, so a result can arrive after the person has moved on.
vi.mock('./drink-review-form', () => ({
  DrinkReviewForm: ({ drink, onLogged }: { drink: { id: string }; onLogged: () => void }) => {
    saves.set(drink.id, onLogged);
    return null;
  },
}));

import { Dialog, DialogContent } from '@/components/ui/dialog';

import DrinkLogFlow from './drink-log-flow';

const row = (id: string, name: string) => ({
  id,
  cafe_id: 'c1',
  slug: id,
  name,
  base: 'hojicha',
  style: 'latte',
  serving: 'hot',
  price: null,
  currency: 'SGD',
  photo_url: null,
  photo_credit: null,
  tea_product_id: null,
  status: 'approved',
});

describe('DrinkLogFlow with a late save', () => {
  it('does not report the current drink as rated when an earlier one finishes', async () => {
    supabase.current = createFakeBrowserClient({
      session: makeSession(),
      results: {
        public_profiles: { data: { is_trusted_taster: false }, error: null },
        drinks: { data: [row('a', 'Drink A'), row('b', 'Drink B')], error: null },
      },
    }).client;
    renderWithQuery(
      <Dialog open>
        <DialogContent>
          <DrinkLogFlow
            onDone={vi.fn()}
            initialCafe={{ id: 'c1', slug: 'kissa', name: 'Kissa', status: 'approved' }}
          />
        </DialogContent>
      </Dialog>
    );

    await userEvent.click(await screen.findByRole('option', { name: /Drink A/ }));
    await screen.findByRole('heading', { name: 'Rate Drink A' });
    await vi.waitFor(() => expect(saves.has('a')).toBe(true));
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    await userEvent.click(await screen.findByRole('option', { name: /Drink B/ }));
    act(() => saves.get('a')?.());

    expect(screen.getByRole('heading', { name: 'Rate Drink B' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Rating saved' })).not.toBeInTheDocument();
  });
});
