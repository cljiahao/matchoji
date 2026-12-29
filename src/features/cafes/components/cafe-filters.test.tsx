// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const push = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

import { CafeFilters } from './cafe-filters';

const props = {
  city: 'singapore' as const,
  areas: ['Bugis', 'Tiong Bahru'],
  area: undefined as string | undefined,
  tasterOnly: false,
  hasTasterReviews: true,
};

beforeEach(() => push.mockReset());

describe('CafeFilters', () => {
  it('is a GET form to /cafes that carries the city', () => {
    const { container } = render(<CafeFilters {...props} city="johor-bahru" />);
    const form = screen.getByRole('form', { name: 'Filter cafés' });
    expect(form).toHaveAttribute('action', '/cafes');
    expect(form).toHaveAttribute('method', 'get');
    expect(container.querySelector('input[name="city"]')).toHaveValue('johor-bahru');
  });

  it('lists the areas after "All areas" and preselects the chosen one', () => {
    render(<CafeFilters {...props} area="Bugis" />);
    const select = screen.getByRole('combobox', { name: 'Area' });
    expect(Array.from(select.querySelectorAll('option')).map((o) => o.textContent)).toEqual([
      'All areas',
      'Bugis',
      'Tiong Bahru',
    ]);
    expect(select).toHaveValue('Bugis');
  });

  it('applies an area as soon as it is chosen, without an Apply button', async () => {
    render(<CafeFilters {...props} tasterOnly />);
    expect(screen.queryByRole('button', { name: 'Apply' })).not.toBeInTheDocument();
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Area' }), 'Tiong Bahru');
    expect(push).toHaveBeenCalledWith('/cafes?city=singapore&area=Tiong+Bahru&taster=1', {
      scroll: false,
    });
  });

  it('applies the taster filter from the keyboard and drops it when unticked', async () => {
    const view = render(<CafeFilters {...props} />);
    screen.getByRole('checkbox', { name: 'Taster-reviewed only' }).focus();
    await userEvent.keyboard(' ');
    expect(push).toHaveBeenLastCalledWith('/cafes?city=singapore&taster=1', { scroll: false });
    view.unmount();

    render(<CafeFilters {...props} area="Bugis" tasterOnly />);
    await userEvent.click(screen.getByRole('checkbox', { name: 'Taster-reviewed only' }));
    expect(push).toHaveBeenLastCalledWith('/cafes?city=singapore&area=Bugis', { scroll: false });
  });

  // The page arrives with the new choice after a navigation or Back, so the fields must follow it.
  it('follows the URL when the props change', () => {
    const view = render(<CafeFilters {...props} area="Bugis" tasterOnly />);
    view.rerender(<CafeFilters {...props} />);
    expect(screen.getByRole('combobox', { name: 'Area' })).toHaveValue('');
    expect(screen.getByRole('checkbox', { name: 'Taster-reviewed only' })).not.toBeChecked();
  });

  it('keeps a submit button for readers without JavaScript', () => {
    expect(renderToString(<CafeFilters {...props} />)).toMatch(
      /<noscript>.*type="submit".*Apply.*<\/noscript>/
    );
  });

  it('shows only the controls that can narrow the list', () => {
    const noAreas = render(<CafeFilters {...props} areas={[]} />);
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(screen.getByRole('checkbox')).toBeInTheDocument();
    noAreas.unmount();

    render(<CafeFilters {...props} hasTasterReviews={false} />);
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.getByRole('combobox')).toBeInTheDocument();
  });

  it('renders nothing when there is nothing to filter', () => {
    const { container } = render(<CafeFilters {...props} areas={[]} hasTasterReviews={false} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('keeps a filter the URL set, even if no café matches it', () => {
    render(
      <CafeFilters {...props} areas={[]} area="Nowhere" tasterOnly hasTasterReviews={false} />
    );
    expect(screen.getByRole('combobox', { name: 'Area' })).toHaveValue('Nowhere');
    expect(screen.getByRole('checkbox', { name: 'Taster-reviewed only' })).toBeChecked();
  });
});
