'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useId, useRef, useState, type FormEvent } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CITIES } from '@/features/cafes';
import { createClient } from '@/integrations/supabase/client';

import { saveCafePhoto, updateCafe } from '../api/admin-service';
import { parseLocation } from '../lib/coordinates';
import { cafePage } from '../lib/pages';
import { cafeFieldsSchema, type CafeFields } from '../schemas';
import type { AdminCafe } from '../types';
import { errorMessage } from './moderation-controls';
import { PhotoUploadControl, type PhotoChange } from './photo-upload-control';
import { ShareLinks } from './share-links';

const selectClass = 'border-input bg-background h-11 w-full rounded-md border px-3 text-sm';

const TEXT_FIELDS = [
  ['name', 'Name'],
  ['area', 'Area'],
  ['address', 'Address'],
  ['instagram_handle', 'Instagram handle (no @)'],
  ['website_url', 'Website (https)'],
  ['lat', 'Latitude'],
  ['lng', 'Longitude'],
] as const;
type FieldKey = (typeof TEXT_FIELDS)[number][0] | 'city_slug';
const KEYS: FieldKey[] = [...TEXT_FIELDS.map(([key]) => key), 'city_slug'];

const LOCATION_HELP = {
  found: 'Latitude and longitude filled in.',
  'short-link':
    'That is a short link, which holds no coordinates. Open it in a browser and paste the full address.',
  unrecognised: 'No coordinates found. Paste a full Google Maps link or “lat, lng”.',
};

function initial(cafe: AdminCafe): Record<FieldKey, string> {
  return {
    name: cafe.name,
    city_slug: cafe.citySlug,
    area: cafe.area ?? '',
    address: cafe.address ?? '',
    instagram_handle: cafe.instagramHandle ?? '',
    website_url: cafe.websiteUrl ?? '',
    lat: cafe.lat === null ? '' : String(cafe.lat),
    lng: cafe.lng === null ? '' : String(cafe.lng),
  };
}

// Only fields the admin changed are sent. A blank coordinate is left alone: the database can
// set a coordinate but this form does not clear one.
export function changedFields(before: Record<FieldKey, string>, after: Record<FieldKey, string>) {
  const out: Record<string, string | number> = {};
  for (const key of KEYS) {
    const value = after[key].trim();
    if (value === before[key].trim()) continue;
    if (key === 'lat' || key === 'lng') {
      if (value !== '') out[key] = Number(value);
    } else out[key] = value;
  }
  return out;
}

export function CafeEditor({
  cafe,
  onSaved,
  photoHeading,
}: {
  cafe: AdminCafe;
  onSaved?: () => void;
  photoHeading?: 'h3' | 'h5';
}) {
  const router = useRouter();
  const id = useId();
  const before = initial(cafe);
  const [values, setValues] = useState(before);
  const [busy, setBusy] = useState(false);
  const [pasted, setPasted] = useState('');
  const [beforePaste, setBeforePaste] = useState<{ lat: string; lng: string } | null>(null);
  const location = pasted.trim() ? parseLocation(pasted) : null;
  const unsavedPhoto = useRef(false);
  const trackPhoto = useCallback((unsaved: boolean) => {
    unsavedPhoto.current = unsaved;
  }, []);

  function paste(text: string) {
    setPasted(text);
    // A half-typed value can parse, so anything unreadable puts the earlier coordinates back.
    const saved = beforePaste ?? { lat: values.lat, lng: values.lng };
    setBeforePaste(saved);
    const parsed = parseLocation(text);
    const next =
      parsed.kind === 'found' ? { lat: String(parsed.lat), lng: String(parsed.lng) } : saved;
    setValues((v) => ({ ...v, ...next }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    // Saving the café can close this editor, which would throw the photo choice away.
    if (unsavedPhoto.current) {
      toast.error('Save the photo first, or clear it.');
      return;
    }
    const fields = changedFields(before, values);
    if (Object.keys(fields).length === 0) {
      toast.message('Nothing changed.');
      return;
    }
    const parsed = cafeFieldsSchema.safeParse(fields);
    if (!parsed.success) {
      toast.error(
        'Check the fields: a name, an https website, a handle without @, real coordinates.'
      );
      return;
    }
    setBusy(true);
    try {
      await updateCafe(createClient(), cafe.id, parsed.data satisfies CafeFields);
      // The saved coordinates are now the earliest there are; restoring older ones would
      // write them back over the save.
      setPasted('');
      setBeforePaste(null);
      toast.success(`${cafe.name} saved.`);
      router.refresh();
      onSaved?.();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function savePhoto(change: PhotoChange) {
    await saveCafePhoto(createClient(), cafe.id, change);
  }

  // The photo control is its own form, so it sits beside the café form, not inside it.
  const fieldsForm = (
    <form onSubmit={submit} className="max-w-xl space-y-4" aria-label="Edit café">
      {cafe.status === 'pending' && (
        <div className="space-y-2">
          <Label htmlFor={`${id}-city`}>City</Label>
          <select
            id={`${id}-city`}
            className={selectClass}
            value={values.city_slug}
            onChange={(e) => setValues({ ...values, city_slug: e.target.value })}
          >
            {CITIES.map((city) => (
              <option key={city.slug} value={city.slug}>
                {city.name}
              </option>
            ))}
          </select>
        </div>
      )}
      {TEXT_FIELDS.map(([key, label]) => (
        <div key={key} className="space-y-4">
          {key === 'lat' && (
            <div className="space-y-2">
              <Label htmlFor={`${id}-location`}>Google Maps link or “lat, lng”</Label>
              <Input
                id={`${id}-location`}
                className="h-11"
                value={pasted}
                aria-describedby={`${id}-location-help`}
                onChange={(e) => paste(e.target.value)}
                // Enter here means "I have pasted", not "save".
                onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
              />
              <p id={`${id}-location-help`} role="status" className="text-muted-foreground text-sm">
                {location && LOCATION_HELP[location.kind]}
              </p>
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor={`${id}-${key}`}>{label}</Label>
            <Input
              id={`${id}-${key}`}
              className="h-11"
              value={values[key]}
              onChange={(e) => {
                // A coordinate typed by hand is the one to restore from now on.
                if (key === 'lat' || key === 'lng') setBeforePaste(null);
                setValues({ ...values, [key]: e.target.value });
              }}
            />
          </div>
        </div>
      ))}
      <Button type="submit" size="lg" className="min-h-11" disabled={busy}>
        {busy ? 'Saving…' : 'Save café'}
      </Button>
    </form>
  );

  return (
    <div className="space-y-8">
      {fieldsForm}
      <PhotoUploadControl
        folder="cafes"
        entityId={cafe.id}
        name={cafe.name}
        current={{ url: cafe.photo?.url ?? null, credit: cafe.photo?.credit ?? null }}
        onSave={savePhoto}
        onUnsavedChange={trackPhoto}
        headingLevel={photoHeading}
      />
    </div>
  );
}

export function CafeEditForm({ cafes, siteUrl }: { cafes: AdminCafe[]; siteUrl: string }) {
  const [id, setId] = useState('');
  const cafe = cafes.find((c) => c.id === id);
  return (
    <section aria-labelledby="edit-cafe" className="space-y-4">
      <h2 id="edit-cafe" className="text-2xl font-bold tracking-tight">
        Edit a café
      </h2>
      <div className="max-w-xl space-y-2">
        <Label htmlFor="edit-cafe-pick">Café</Label>
        <select
          id="edit-cafe-pick"
          className={selectClass}
          value={id}
          onChange={(e) => setId(e.target.value)}
        >
          <option value="">Pick a café</option>
          {cafes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
              {c.area ? ` · ${c.area}` : ''}
            </option>
          ))}
        </select>
      </div>
      {cafe && (
        <>
          <ShareLinks page={cafePage(cafe.name, cafe.slug)} siteUrl={siteUrl} />
          <CafeEditor key={cafe.id} cafe={cafe} />
        </>
      )}
    </section>
  );
}
