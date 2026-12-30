'use client';

import { useRouter } from 'next/navigation';
import { startTransition, useOptimistic, type FormEvent } from 'react';

import { Button } from '@/components/ui/button';
import type { DrinkBase, DrinkStyle } from '@/integrations/supabase/database.types';
import { PAGE_ROUTES } from '@/lib/constants/routes';

import { drinksHref } from '../lib/drink-lists';
import { BASE_LABELS, STYLE_LABELS } from '../lib/labels';
import { DRINK_BASES } from '../schemas/drink.schema';
import type { CitySlug } from '../types';

interface DrinkFiltersProps {
  city: CitySlug;
  base?: DrinkBase;
  style?: DrinkStyle;
  area?: string;
  // Only the choices that have a drink in this city.
  styles: DrinkStyle[];
  areas: string[];
}

// What the selects show; '' is "all".
interface Chosen {
  base: DrinkBase | '';
  style: DrinkStyle | '';
  area: string;
}

// A chosen value stays listed even when nothing has it, or it could not be seen or undone.
const including = <T,>(values: T[], chosen: T | undefined): T[] =>
  chosen && !values.includes(chosen) ? [chosen, ...values] : values;

const SELECT =
  'border-input bg-background text-foreground h-11 max-w-full rounded-full border px-4 text-sm';

// A GET form, like the café filters: with script each change navigates at once, without it the
// noscript button submits.
export function DrinkFilters({ city, base, style, area, styles, areas }: DrinkFiltersProps) {
  const router = useRouter();
  const [chosen, setChosen] = useOptimistic<Chosen>({
    base: base ?? '',
    style: style ?? '',
    area: area ?? '',
  });
  const styleOptions = including(styles, style);
  const areaOptions = including(areas, area);

  function apply(next: Chosen) {
    startTransition(() => {
      setChosen(next);
      router.push(
        drinksHref({
          city,
          base: next.base || undefined,
          style: next.style || undefined,
          area: next.area || undefined,
        }),
        { scroll: false }
      );
    });
  }

  return (
    <form
      action={PAGE_ROUTES.DRINKS}
      method="get"
      aria-label="Filter drinks"
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        apply(chosen);
      }}
      className="flex flex-wrap items-center gap-3"
    >
      <input type="hidden" name="city" value={city} />
      <select
        name="base"
        aria-label="Tea"
        value={chosen.base}
        onChange={(e) => apply({ ...chosen, base: e.target.value as DrinkBase | '' })}
        className={SELECT}
      >
        <option value="">All teas</option>
        {DRINK_BASES.map((b) => (
          <option key={b} value={b}>
            {BASE_LABELS[b]}
          </option>
        ))}
      </select>
      {styleOptions.length > 0 && (
        <select
          name="style"
          aria-label="Style"
          value={chosen.style}
          onChange={(e) => apply({ ...chosen, style: e.target.value as DrinkStyle | '' })}
          className={SELECT}
        >
          <option value="">All styles</option>
          {styleOptions.map((s) => (
            <option key={s} value={s}>
              {STYLE_LABELS[s]}
            </option>
          ))}
        </select>
      )}
      {areaOptions.length > 0 && (
        <select
          name="area"
          aria-label="Area"
          value={chosen.area}
          onChange={(e) => apply({ ...chosen, area: e.target.value })}
          className={SELECT}
        >
          <option value="">All areas</option>
          {areaOptions.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
      )}
      <noscript>
        <Button type="submit" variant="outline" className="min-h-11">
          Apply
        </Button>
      </noscript>
    </form>
  );
}
