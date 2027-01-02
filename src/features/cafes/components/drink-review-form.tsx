'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ImagePlus, Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { Controller, useForm, useFormContext } from 'react-hook-form';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { Form } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { CustomFormField } from '@/components/widgets';
import { useSession, useSignInPrompt } from '@/features/auth';
import { FlavorNotePicker, StarRatingInput, localToday, type Review } from '@/features/reviews';
import type { DrinkBase } from '@/integrations/supabase/database.types';
import { PhotoError } from '@/lib/images';

import { drinkReviewErrorMessage } from '../api/cafes-mutations';
import { useLogDrinkReview } from '../hooks/use-log-drink-review.mutation';
import { useUpdateDrinkReview } from '../hooks/use-update-drink-review.mutation';
import {
  drinkReviewSchemaFor,
  type DrinkReviewInput,
  type DrinkReviewOutput,
} from '../schemas/drink-review.schema';
import { DisclosureRadios } from './disclosure-radios';
import { MoreFields, useMoreFields } from './more-fields';
import { ScaleInput } from './scale-input';

type ScaleName = 'sweetness' | 'body' | 'bitterness' | 'teaStrength' | 'roast';

// The fields behind "Add taste details", in screen order. A taster's date stands outside it.
const TASTE_FIELDS = [
  'flavorNotes',
  'sweetness',
  'body',
  'bitterness',
  'teaStrength',
  'roast',
] as const;
const DETAIL_FIELDS = ['tastedOn', ...TASTE_FIELDS] as const;

// A saved review always has a date, so only the answers someone chose to give open the details.
function hasTasteDetails({ flavorNotes, profile, teaStrength, roast }: Review): boolean {
  return [...Object.values(profile), teaStrength, roast, flavorNotes.length || null].some(
    (value) => value !== null && value !== undefined
  );
}

interface DrinkReviewFormProps {
  drink: { id: string; name: string; base: DrinkBase };
  // Trusted tasters post an Instagram link and a disclosure with every drink review.
  isTaster: boolean;
  // Set to edit this review instead of logging a new one.
  review?: Review;
  onLogged?: () => void;
  // Lets a caller keep the person on this form while the save is in flight.
  onSavingChange?: (saving: boolean) => void;
}

// Every field gets a defined value so inputs stay controlled. Disclosure is left unset: the
// taster has to choose it.
function emptyReview(isTaster: boolean): DrinkReviewInput {
  return {
    stars: 0,
    notes: '',
    flavorNotes: [],
    tastedOn: localToday(),
    ...(isTaster ? { instagramUrl: '' } : {}),
  };
}

function fromReview(review: Review): DrinkReviewInput {
  return {
    stars: review.stars,
    notes: review.notes ?? '',
    flavorNotes: review.flavorNotes,
    sweetness: review.profile.sweetness,
    body: review.profile.body,
    bitterness: review.profile.bitterness,
    teaStrength: review.teaStrength ?? undefined,
    roast: review.roast ?? undefined,
    tastedOn: review.tastedOn,
    instagramUrl: review.instagramUrl ?? '',
    disclosure: review.instagramUrl ? review.disclosure : undefined,
  };
}

// Opened only for signed-in visitors; a session that lapses mid-form sends them to sign in.
export function DrinkReviewForm(props: DrinkReviewFormProps) {
  const { drink, isTaster, review, onLogged, onSavingChange } = props;
  const [photo, setPhoto] = useState<File | null>(null);
  const { session, isLoading: sessionLoading } = useSession();
  const promptSignIn = useSignInPrompt();
  const router = useRouter();
  const logReview = useLogDrinkReview();
  const updateReview = useUpdateDrinkReview();

  const resolver = useMemo(
    () => zodResolver(drinkReviewSchemaFor({ isTaster, base: drink.base })),
    [isTaster, drink.base]
  );
  const form = useForm<DrinkReviewInput, unknown, DrinkReviewOutput>({
    resolver,
    defaultValues: review ? fromReview(review) : emptyReview(isTaster),
  });

  const details = useMoreFields(
    isTaster ? TASTE_FIELDS : DETAIL_FIELDS,
    review ? hasTasteDetails(review) : false
  );
  const tastedOn = (
    <div data-field="tastedOn">
      <CustomFormField name="tastedOn" label="Tasted on">
        <Input type="date" max={localToday()} className="h-11 w-44" />
      </CustomFormField>
    </div>
  );

  async function handleSubmit(values: DrinkReviewOutput) {
    if (!session) {
      promptSignIn({ reason: 'Sign in to rate café drinks.' });
      return;
    }
    onSavingChange?.(true);
    try {
      if (review) {
        await updateReview.mutateAsync({
          ...values,
          reviewId: review.id,
          userId: session.user.id,
          currentPhotoUrl: review.photoUrl,
          photo,
        });
        toast.success('Rating updated.');
      } else {
        await logReview.mutateAsync({
          ...values,
          drinkId: drink.id,
          userId: session.user.id,
          photo,
        });
        toast.success('Rating saved.');
        form.reset(emptyReview(isTaster));
        setPhoto(null);
      }
      onLogged?.();
      router.refresh();
    } catch (error) {
      toast.error(error instanceof PhotoError ? error.message : drinkReviewErrorMessage(error));
    } finally {
      onSavingChange?.(false);
    }
  }

  const pending = logReview.isPending || updateReview.isPending;

  return (
    <Form {...form}>
      <form
        noValidate
        onSubmit={form.handleSubmit(handleSubmit, details.revealError)}
        className="space-y-4"
      >
        <CustomFormField name="stars" label="Rating">
          <StarRatingInput category={drink.base} />
        </CustomFormField>
        <CustomFormField name="notes" label="Tasting notes (optional)">
          <Textarea rows={1} className="min-h-11" placeholder="Creamy, not too sweet…" />
        </CustomFormField>

        <div className="space-y-2">
          <Label htmlFor="drink-photo">Photo (optional)</Label>
          <input
            id="drink-photo"
            type="file"
            accept="image/*"
            className="peer sr-only"
            onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
          />
          <label
            htmlFor="drink-photo"
            className="border-input bg-card peer-focus-visible:ring-ring flex min-h-11 cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm peer-focus-visible:ring-2"
          >
            <ImagePlus aria-hidden="true" className="text-muted-foreground h-4 w-4" />
            <span className={photo ? 'truncate' : 'text-muted-foreground'} title={photo?.name}>
              {photo?.name ??
                (review?.photoUrl ? 'Replace your photo' : 'Add a photo of your drink')}
            </span>
          </label>
        </div>

        <MoreFields
          label="Add taste details"
          open={details.open}
          onOpenChange={details.setOpen}
          panelRef={details.panelRef}
        >
          {!isTaster && tastedOn}
          <div data-field="flavorNotes">
            <CustomFormField name="flavorNotes" label="Flavour notes">
              <FlavorNotePicker category={drink.base} />
            </CustomFormField>
          </div>
          <div role="group" aria-labelledby="drink-scales-label" className="space-y-1">
            <p id="drink-scales-label" className="mb-2 text-sm font-medium">
              How it tasted
            </p>
            <ScaleField name="sweetness" label="Sweetness" />
            <ScaleField name="body" label="Body" />
            <ScaleField name="bitterness" label="Bitterness" />
            <ScaleField name="teaStrength" label="Tea strength" />
            {drink.base === 'hojicha' && <ScaleField name="roast" label="Roast" />}
          </div>
        </MoreFields>

        {isTaster && (
          <fieldset className="border-border space-y-4 border-t pt-4">
            <legend className="float-left mb-1 w-full text-sm font-medium">
              Your Instagram post
            </legend>
            {tastedOn}
            <CustomFormField name="instagramUrl" label="Post or reel link">
              <Input
                className="h-11"
                inputMode="url"
                autoCapitalize="none"
                placeholder="https://www.instagram.com/p/…"
              />
            </CustomFormField>
            <Controller
              name="disclosure"
              control={form.control}
              render={({ field: { ref, value, onChange, onBlur }, fieldState }) => (
                <div className="space-y-2">
                  <DisclosureRadios
                    ref={ref}
                    legend="Was this drink gifted, paid or invited?"
                    value={value}
                    onChange={onChange}
                    onBlur={onBlur}
                    invalid={fieldState.invalid}
                  />
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </div>
              )}
            />
          </fieldset>
        )}

        <Button
          type="submit"
          size="lg"
          disabled={pending || sessionLoading}
          className="min-h-11 w-full"
        >
          {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
          {review ? 'Save changes' : 'Save rating'}
        </Button>
      </form>
    </Form>
  );
}

function ScaleField({ name, label }: { name: ScaleName; label: string }) {
  const { control } = useFormContext<DrinkReviewInput>();
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <div data-field={name}>
          <ScaleInput
            label={label}
            value={typeof field.value === 'number' ? field.value : undefined}
            onChange={field.onChange}
          />
          {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
        </div>
      )}
    />
  );
}
