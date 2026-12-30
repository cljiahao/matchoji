// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const push = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

import { DrinkFilters } from './drink-filters';

const options = { styles: ['latte' as const, 'float' as const], areas: ['Bugis', 'Tiong Bahru'] };

const choose = (name: string, value: string) =>
  fireEvent.change(screen.getByRole('combobox', { name }), { target: { value } });

beforeEach(() => push.mockReset());

describe('DrinkFilters', () => {
  it('offers only the styles and areas it is given', () => {
    render(<DrinkFilters city="singapore" {...options} />);
    const labels = (name: string) =>
      [...(screen.getByRole('combobox', { name }) as HTMLSelectElement).options].map(
        (o) => o.textContent
      );
    expect(labels('Tea')).toEqual(['All teas', 'Hojicha', 'Matcha']);
    expect(labels('Style')).toEqual(['All styles', 'Latte', 'Float']);
    expect(labels('Area')).toEqual(['All areas', 'Bugis', 'Tiong Bahru']);
  });

  it.each([
    ['Tea', 'matcha', '/drinks?city=singapore&base=matcha'],
    ['Style', 'latte', '/drinks?city=singapore&style=latte'],
    ['Area', 'Bugis', '/drinks?city=singapore&area=Bugis'],
  ])('applies %s on its own', (name, value, href) => {
    render(<DrinkFilters city="singapore" {...options} />);
    choose(name, value);
    expect(push).toHaveBeenCalledWith(href, { scroll: false });
  });

  it('keeps the other filters when one changes, and clears one back to all', () => {
    render(
      <DrinkFilters city="johor-bahru" base="hojicha" style="latte" area="Bugis" {...options} />
    );
    choose('Area', 'Tiong Bahru');
    expect(push).toHaveBeenLastCalledWith(
      '/drinks?city=johor-bahru&base=hojicha&style=latte&area=Tiong+Bahru',
      { scroll: false }
    );
    choose('Tea', '');
    expect(push.mock.lastCall?.[0]).not.toContain('base=');
  });

  it('keeps a chosen value visible when nothing has it, so it can be undone', () => {
    render(<DrinkFilters city="singapore" style="float" styles={['latte']} areas={[]} />);
    expect(screen.getByRole('combobox', { name: 'Style' })).toHaveProperty('value', 'float');
    expect(screen.queryByRole('combobox', { name: 'Area' })).toBeNull();
  });

  it('is a plain GET form to /drinks, so it works without script', () => {
    const { container } = render(<DrinkFilters city="singapore" {...options} />);
    const form = container.querySelector('form');
    expect(form?.getAttribute('action')).toBe('/drinks');
    expect(form?.getAttribute('method')).toBe('get');
    expect(container.querySelector('input[name="city"]')).toHaveProperty('value', 'singapore');
    expect([...container.querySelectorAll('select')].map((s) => s.getAttribute('name'))).toEqual([
      'base',
      'style',
      'area',
    ]);
    expect(container.querySelector('input[name="page"]')).toBeNull();
  });
});
