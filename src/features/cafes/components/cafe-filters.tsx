'use client';

import { useRouter } from 'next/navigation';
import { startTransition, useOptimistic, type FormEvent } from 'react';

import { Button } from '@/components/ui/button';

import type { CitySlug } from '../types';

interface CafeFiltersProps {
  city: CitySlug;
  areas: string[];
  area: string | undefined;
  tasterOnly: boolean;
  // Whether any café in the city has a taster review, so the checkbox could narrow the list.
  hasTasterReviews: boolean;
}

// A GET form: the filters live in the URL, so a filtered list can be shared. With script each
// change navigates at once; without it the noscript button submits the form.
export function CafeFilters({ city, areas, area, tasterOnly, hasTasterReviews }: CafeFiltersProps) {
  const router = useRouter();
  const [chosen, setChosen] = useOptimistic({ area: area ?? '', tasterOnly });
  const options = area && !areas.includes(area) ? [area, ...areas] : areas;
  const showTaster = hasTasterReviews || tasterOnly;

  if (options.length === 0 && !showTaster) return null;

  function apply(next: typeof chosen) {
    const query = new URLSearchParams({ city });
    if (next.area) query.set('area', next.area);
    if (next.tasterOnly) query.set('taster', '1');
    startTransition(() => {
      setChosen(next);
      router.push(`/cafes?${query}`, { scroll: false });
    });
  }

  return (
    <form
      action="/cafes"
      method="get"
      aria-label="Filter cafés"
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        apply(chosen);
      }}
      className="flex flex-wrap items-center gap-x-5 gap-y-2"
    >
      <input type="hidden" name="city" value={city} />
      {options.length > 0 && (
        <select
          name="area"
          aria-label="Area"
          value={chosen.area}
          onChange={(e) => apply({ ...chosen, area: e.target.value })}
          className="border-input bg-background text-foreground h-11 max-w-full rounded-full border px-4 text-sm"
        >
          <option value="">All areas</option>
          {options.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
      )}
      {showTaster && (
        <label className="text-muted-foreground flex min-h-11 items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="taster"
            value="1"
            checked={chosen.tasterOnly}
            onChange={(e) => apply({ ...chosen, tasterOnly: e.target.checked })}
            className="accent-brand size-5"
          />
          Taster-reviewed only
        </label>
      )}
      <noscript>
        <Button type="submit" variant="outline" className="min-h-11">
          Apply
        </Button>
      </noscript>
    </form>
  );
}
