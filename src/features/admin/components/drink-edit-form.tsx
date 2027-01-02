'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useId, useRef, useState, type FormEvent } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { createClient } from '@/integrations/supabase/client';

import { updateDrink } from '../api/admin-service';
import { drinkPage } from '../lib/pages';
import { drinkFieldsSchema } from '../schemas';
import type { AdminDrink, CatalogueTea } from '../types';
import { errorMessage } from './moderation-controls';
import { PhotoUploadControl, type PhotoChange } from './photo-upload-control';
import { ShareLinks } from './share-links';

const selectClass = 'border-input bg-background h-11 w-full rounded-md border px-3 text-sm';

interface Draft {
  name: string;
  base: AdminDrink['base'];
  style: AdminDrink['style'];
  serving: AdminDrink['serving'];
  price: string;
  tea_product_id: string;
}

const draftOf = (d: AdminDrink): Draft => ({
  name: d.name,
  base: d.base,
  style: d.style,
  serving: d.serving,
  price: d.price === null ? '' : String(d.price),
  tea_product_id: d.teaProductId ?? '',
});

// Only changed fields are sent; a blanked price clears it.
export function changedDrinkFields(before: Draft, after: Draft) {
  const out: Record<string, string | number> = {};
  for (const key of Object.keys(before) as (keyof Draft)[]) {
    const value = after[key].trim();
    if (value === before[key].trim()) continue;
    if (key === 'price') out.price = value === '' ? '' : Number(value);
    else out[key] = value;
  }
  return out;
}

export function DrinkEditor({
  drink,
  teas,
  onSaved,
  photoHeading,
}: {
  drink: AdminDrink;
  teas: CatalogueTea[];
  onSaved?: () => void;
  photoHeading?: 'h3' | 'h5';
}) {
  const router = useRouter();
  const id = useId();
  const before = draftOf(drink);
  const [v, setV] = useState(before);
  const [busy, setBusy] = useState(false);
  const unsavedPhoto = useRef(false);
  const trackPhoto = useCallback((unsaved: boolean) => {
    unsavedPhoto.current = unsaved;
  }, []);
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setV({ ...v, [key]: value });

  async function submit(event: FormEvent) {
    event.preventDefault();
    // Saving the drink can close this editor, which would throw the photo choice away.
    if (unsavedPhoto.current) {
      toast.error('Save the photo first, or clear it.');
      return;
    }
    const fields = changedDrinkFields(before, v);
    if (Object.keys(fields).length === 0) {
      toast.message('Nothing changed.');
      return;
    }
    const parsed = drinkFieldsSchema.safeParse(fields);
    if (!parsed.success) {
      toast.error('Check the fields: a name, and a price of zero or more.');
      return;
    }
    setBusy(true);
    try {
      await updateDrink(createClient(), drink.id, parsed.data);
      toast.success(`${drink.name} saved.`);
      router.refresh();
      onSaved?.();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function savePhoto({ photo, credit }: PhotoChange) {
    await updateDrink(createClient(), drink.id, {
      ...(photo !== undefined && { photo_url: photo?.url ?? '' }),
      photo_credit: credit,
    });
  }

  // The photo control is its own form, so it sits beside the drink form, not inside it.
  return (
    <div className="space-y-8">
      <form onSubmit={submit} className="max-w-xl space-y-4" aria-label="Edit drink">
        <div className="space-y-2">
          <Label htmlFor={`${id}-name`}>Name</Label>
          <Input
            id={`${id}-name`}
            className="h-11"
            value={v.name}
            onChange={(e) => set('name', e.target.value)}
          />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-2">
            <Label htmlFor={`${id}-base`}>Base</Label>
            <select
              id={`${id}-base`}
              className={selectClass}
              value={v.base}
              onChange={(e) => set('base', e.target.value as Draft['base'])}
            >
              <option value="hojicha">Hojicha</option>
              <option value="matcha">Matcha</option>
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor={`${id}-style`}>Style</Label>
            <select
              id={`${id}-style`}
              className={selectClass}
              value={v.style}
              onChange={(e) => set('style', e.target.value as Draft['style'])}
            >
              <option value="latte">Latte</option>
              <option value="straight">Straight</option>
              <option value="float">Float</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor={`${id}-serving`}>Serving</Label>
            <select
              id={`${id}-serving`}
              className={selectClass}
              value={v.serving}
              onChange={(e) => set('serving', e.target.value as Draft['serving'])}
            >
              <option value="hot">Hot</option>
              <option value="iced">Iced</option>
              <option value="both">Both</option>
            </select>
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${id}-price`}>Price</Label>
          <Input
            id={`${id}-price`}
            className="h-11"
            inputMode="decimal"
            value={v.price}
            onChange={(e) => set('price', e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${id}-tea`}>Tea it is made with</Label>
          <select
            id={`${id}-tea`}
            className={selectClass}
            value={v.tea_product_id}
            onChange={(e) => set('tea_product_id', e.target.value)}
          >
            <option value="">No tea linked</option>
            {teas.map((t) => (
              <option key={t.id} value={t.id}>
                {t.brand ? `${t.name} · ${t.brand}` : t.name}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit" size="lg" className="min-h-11" disabled={busy}>
          {busy ? 'Saving…' : 'Save drink'}
        </Button>
      </form>
      <PhotoUploadControl
        folder="drinks"
        entityId={drink.id}
        name={drink.name}
        current={{ url: drink.photoUrl, credit: drink.photoCredit }}
        onSave={savePhoto}
        onUnsavedChange={trackPhoto}
        headingLevel={photoHeading}
      />
    </div>
  );
}

export function DrinkEditForm({
  drinks,
  teas,
  siteUrl,
}: {
  drinks: AdminDrink[];
  teas: CatalogueTea[];
  siteUrl: string;
}) {
  const [id, setId] = useState('');
  const drink = drinks.find((d) => d.id === id);
  return (
    <section aria-labelledby="edit-drink" className="space-y-4">
      <h2 id="edit-drink" className="text-2xl font-bold tracking-tight">
        Edit a drink
      </h2>
      <div className="max-w-xl space-y-2">
        <Label htmlFor="edit-drink-pick">Drink</Label>
        <select
          id="edit-drink-pick"
          className={selectClass}
          value={id}
          onChange={(e) => setId(e.target.value)}
        >
          <option value="">Pick a drink</option>
          {drinks.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name} · {d.cafeName}
            </option>
          ))}
        </select>
      </div>
      {drink && (
        <>
          {drink.cafeStatus === 'approved' ? (
            <ShareLinks
              page={drinkPage(drink.name, drink.cafeSlug, drink.slug)}
              siteUrl={siteUrl}
            />
          ) : (
            <p className="text-muted-foreground text-sm">
              Its café is not listed, so this drink has no page.
            </p>
          )}
          <DrinkEditor key={drink.id} drink={drink} teas={teas} />
        </>
      )}
    </section>
  );
}
