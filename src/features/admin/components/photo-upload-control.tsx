'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { z } from 'zod';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { createClient } from '@/integrations/supabase/client';
import { redrawPhoto } from '@/lib/images';

import {
  deletePhoto,
  ownPhotoPath,
  uploadPhoto,
  type PhotoFolder,
  type StoredPhoto,
} from '../api/photo-storage';
import { errorMessage } from './moderation-controls';

export const photoCreditSchema = z.string().trim().min(1).max(200);

// What the caller's save action has to record. `photo` is left out when only the credit changes
// and null when the photo is removed (the credit is then empty).
export interface PhotoChange {
  photo?: StoredPhoto | null;
  credit: string;
}

export interface PhotoUploadControlProps {
  folder: PhotoFolder;
  entityId: string;
  // Used in the image description.
  name: string;
  current: { url: string | null; credit: string | null };
  onSave: (change: PhotoChange) => Promise<void>;
  // Told while a chosen file or an edited credit is waiting, so the form around it can hold its own
  // save back instead of closing over them.
  onUnsavedChange?: (unsaved: boolean) => void;
  // Set to fit the headings around the control.
  headingLevel?: 'h3' | 'h5';
}

// Why Save photo is off, or null when it can be used.
function saveBlocker(chosen: boolean, saved: boolean, credited: boolean, permitted: boolean) {
  if (!chosen && !saved) return 'Choose a photo first.';
  if (!credited) return 'Add a photo credit.';
  if (chosen && !permitted) return 'Tick the box to confirm you may use this photo.';
  return null;
}

export function PhotoUploadControl({
  folder,
  entityId,
  name,
  current,
  onSave,
  onUnsavedChange,
  headingLevel: Heading = 'h3',
}: PhotoUploadControlProps) {
  const router = useRouter();
  const id = useId();
  const propCredit = current.credit ?? '';
  // Kept here as well as in props, so a second save before the refresh acts on the new file.
  const [saved, setSaved] = useState({ url: current.url, credit: propCredit });
  const [seen, setSeen] = useState(saved);
  const [credit, setCredit] = useState(propCredit);
  const [file, setFile] = useState<File | null>(null);
  const [permitted, setPermitted] = useState(false);
  const [busy, setBusy] = useState(false);
  // A file input cannot be cleared by value, so it is remounted.
  const [round, setRound] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const confirmedRemove = useRef(false);

  const { url } = saved;
  const unsaved = file !== null || credit.trim() !== saved.credit.trim();
  // Newer props are taken once nothing here would be lost, so a deleted file's link never lingers.
  if (!unsaved && !busy && (seen.url !== current.url || seen.credit !== propCredit)) {
    setSeen({ url: current.url, credit: propCredit });
    setSaved({ url: current.url, credit: propCredit });
    setCredit(propCredit);
  }

  useEffect(() => {
    onUnsavedChange?.(unsaved);
  }, [unsaved, onUnsavedChange]);

  const parsedCredit = photoCreditSchema.safeParse(credit);
  const blockedBy = saveBlocker(file !== null, url !== null, parsedCredit.success, permitted);

  function resetChoice() {
    setFile(null);
    setPermitted(false);
    setRound((n) => n + 1);
  }

  // The record is saved before the old file goes, so a failure never leaves it pointing at nothing.
  async function commit(chosen: File | null, change: PhotoChange, done: string) {
    setBusy(true);
    try {
      const supabase = createClient();
      const old = ownPhotoPath(supabase, folder, entityId, url);
      let added: StoredPhoto | undefined;
      if (chosen) {
        added = await uploadPhoto(supabase, folder, entityId, await redrawPhoto(chosen));
      }
      try {
        await onSave(added ? { ...change, photo: added } : change);
      } catch (error) {
        if (added) {
          await deletePhoto(supabase, added.path).catch(() =>
            toast.error('The uploaded file could not be deleted.')
          );
        }
        throw error;
      }
      const replaced = added !== undefined || change.photo === null;
      setSaved({ url: replaced ? (added?.url ?? null) : url, credit: change.credit });
      // What the props hold now predates this save.
      setSeen({ url: current.url, credit: propCredit });
      setCredit(change.credit);
      resetChoice();
      toast.success(done);
      if (replaced && old) {
        await deletePhoto(supabase, old).catch((error: unknown) =>
          toast.error(`The old photo file could not be deleted: ${errorMessage(error)}`)
        );
      }
      router.refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
      restoreFocus();
    }
  }

  // The button that was pressed is disabled or gone by now, which drops focus to the page body.
  function restoreFocus() {
    const active = document.activeElement;
    if (active === document.body || formRef.current?.contains(active)) headingRef.current?.focus();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (blockedBy || !parsedCredit.success) return;
    await commit(file, { credit: parsedCredit.data }, 'Photo saved.');
  }

  return (
    <form
      ref={formRef}
      onSubmit={submit}
      className="max-w-xl space-y-4"
      aria-label={`Photo, ${name}`}
    >
      <Heading ref={headingRef} tabIndex={-1} className="text-sm font-semibold">
        Photo
      </Heading>
      {url ? (
        // A preview of whatever is saved, which for an older link may be on a host next/image
        // is not configured for.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={`Photo of ${name}`} className="max-h-60 rounded-2xl" />
      ) : (
        <p className="text-muted-foreground text-sm">No photo yet.</p>
      )}
      <div className="space-y-2">
        <Label htmlFor={`${id}-file`}>Choose photo</Label>
        <Input
          key={round}
          id={`${id}-file`}
          type="file"
          accept="image/*"
          className="h-11 py-1.5"
          disabled={busy}
          onChange={(e) => {
            setFile(e.target.files?.[0] ?? null);
            setPermitted(false);
          }}
        />
      </div>
      {url && (
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button type="button" variant="outline" size="lg" className="min-h-11" disabled={busy}>
              Remove photo
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent
            onCloseAutoFocus={(event) => {
              if (!confirmedRemove.current) return;
              confirmedRemove.current = false;
              event.preventDefault();
              headingRef.current?.focus();
            }}
          >
            <AlertDialogHeader>
              <AlertDialogTitle>Remove this photo?</AlertDialogTitle>
              <AlertDialogDescription>
                The photo and its credit come off {name}. This cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel className="min-h-11">Cancel</AlertDialogCancel>
              <AlertDialogAction
                className="min-h-11"
                onClick={() => {
                  confirmedRemove.current = true;
                  void commit(null, { photo: null, credit: '' }, 'Photo removed.');
                }}
              >
                Remove
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
      <div className="space-y-2">
        <Label htmlFor={`${id}-credit`}>Photo credit</Label>
        <Input
          id={`${id}-credit`}
          className="h-11"
          maxLength={200}
          required
          disabled={busy}
          value={credit}
          onChange={(e) => setCredit(e.target.value)}
        />
      </div>
      <div className="space-y-1">
        <div className="flex min-h-11 items-center gap-2">
          <input
            id={`${id}-permitted`}
            type="checkbox"
            className="size-4 shrink-0"
            disabled={!file || busy}
            checked={permitted}
            onChange={(e) => setPermitted(e.target.checked)}
          />
          <Label htmlFor={`${id}-permitted`} className="min-h-11 flex-1">
            I took this photo, or have permission to use it here.
          </Label>
        </div>
        <p className="text-muted-foreground text-sm">
          Avoid photos where strangers can be recognised.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="submit"
          size="lg"
          className="min-h-11"
          disabled={busy || blockedBy !== null}
          aria-describedby={blockedBy ? `${id}-blocked` : undefined}
        >
          {busy ? 'Saving…' : 'Save photo'}
        </Button>
        {unsaved && (
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="min-h-11"
            disabled={busy}
            onClick={() => {
              resetChoice();
              setCredit(saved.credit);
              headingRef.current?.focus();
            }}
          >
            Clear changes
          </Button>
        )}
        {blockedBy && (
          <p id={`${id}-blocked`} className="text-muted-foreground text-sm">
            {blockedBy}
          </p>
        )}
      </div>
    </form>
  );
}
