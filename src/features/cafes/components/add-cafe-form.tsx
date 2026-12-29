'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { CustomFormField } from '@/components/widgets';

import { FriendlyError } from '../api/cafes-mutations';
import { useCreateCafe } from '../hooks/use-create-cafe.mutation';
import { CITIES, currentCity } from '../lib/city';
import { cafeSchema, type CafeInput, type CafeOutput } from '../schemas/cafe.schema';
import type { Cafe } from '../types';
import { MoreFields, useMoreFields } from './more-fields';
import { OptionSelect } from './option-select';

const CITY_OPTIONS = CITIES.map((c) => ({ value: c.slug, label: c.name }));
const MORE_FIELDS = ['area', 'address', 'instagramHandle', 'websiteUrl'] as const;

interface AddCafeFormProps {
  initialName?: string;
  onAdded: (cafe: Cafe) => void;
  onCancel: () => void;
}

// A new café waits for review, but its adder can already rate it, so the flow carries on.
export function AddCafeForm({ initialName = '', onAdded, onCancel }: AddCafeFormProps) {
  const createCafe = useCreateCafe();
  const more = useMoreFields(MORE_FIELDS);
  const form = useForm<CafeInput, unknown, CafeOutput>({
    resolver: zodResolver(cafeSchema),
    defaultValues: {
      name: initialName,
      citySlug: currentCity(),
      area: '',
      address: '',
      instagramHandle: '',
      websiteUrl: '',
    },
  });

  async function handleSubmit(values: CafeOutput) {
    try {
      onAdded(await createCafe.mutateAsync(values));
    } catch (error) {
      toast.error(
        error instanceof FriendlyError ? error.message : 'Could not add that café. Try again.'
      );
    }
  }

  return (
    <Form {...form}>
      <form
        noValidate
        onSubmit={form.handleSubmit(handleSubmit, more.revealError)}
        className="space-y-4"
      >
        <CustomFormField name="name" label="Café name">
          <Input className="h-11" autoComplete="off" />
        </CustomFormField>
        <CustomFormField name="citySlug" label="City">
          <OptionSelect options={CITY_OPTIONS} placeholder="Pick a city" />
        </CustomFormField>
        <MoreFields
          label="Add area, address or links"
          open={more.open}
          onOpenChange={more.setOpen}
          panelRef={more.panelRef}
        >
          <div data-field="area">
            <CustomFormField name="area" label="Area (optional)">
              <Input className="h-11" placeholder="e.g. Tiong Bahru" />
            </CustomFormField>
          </div>
          <div data-field="address">
            <CustomFormField name="address" label="Address (optional)">
              <Input className="h-11" />
            </CustomFormField>
          </div>
          <div data-field="instagramHandle">
            <CustomFormField name="instagramHandle" label="Instagram (optional)">
              <Input className="h-11" placeholder="@handle" autoCapitalize="none" />
            </CustomFormField>
          </div>
          <div data-field="websiteUrl">
            <CustomFormField name="websiteUrl" label="Website (optional)">
              <Input className="h-11" inputMode="url" placeholder="https://…" />
            </CustomFormField>
          </div>
        </MoreFields>
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={onCancel} className="min-h-11 flex-1">
            Back
          </Button>
          <Button type="submit" disabled={createCafe.isPending} className="min-h-11 flex-1">
            {createCafe.isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
            Add café
          </Button>
        </div>
      </form>
    </Form>
  );
}
