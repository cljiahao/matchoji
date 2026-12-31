import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/integrations/supabase/database.types';

import { idSchema } from '../schemas';

type Client = SupabaseClient<Database>;

export type PhotoFolder = 'drinks' | 'cafes';

export interface StoredPhoto {
  path: string;
  url: string;
}

const BUCKET = 'product-images';

export async function uploadPhoto(
  supabase: Client,
  folder: PhotoFolder,
  id: string,
  file: File
): Promise<StoredPhoto> {
  const path = `${folder}/${idSchema.parse(id)}/${crypto.randomUUID()}.jpg`;
  const bucket = supabase.storage.from(BUCKET);
  const { error } = await bucket.upload(path, file, { contentType: 'image/jpeg' });
  if (error) throw error;
  return { path, url: bucket.getPublicUrl(path).data.publicUrl };
}

// The storage path behind a saved link, or null unless it is a file in this entity's own folder.
// Anything else (another host, a tea photo, another drink's file) must never be deleted.
export function ownPhotoPath(
  supabase: Client,
  folder: PhotoFolder,
  id: string,
  url: string | null
): string | null {
  if (!url) return null;
  const prefix = `${folder}/${id}/`;
  const base = supabase.storage.from(BUCKET).getPublicUrl(prefix).data.publicUrl;
  if (!url.startsWith(base)) return null;
  const name = url.slice(base.length);
  return /^[A-Za-z0-9_-]+\.[A-Za-z0-9]+$/.test(name) ? prefix + name : null;
}

export async function deletePhoto(supabase: Client, path: string): Promise<void> {
  const { data, error } = await supabase.storage.from(BUCKET).remove([path]);
  if (error) throw error;
  // A delete that row-level security refuses reports no error, only that nothing was removed.
  if (data.length === 0) throw new Error('The file was not deleted.');
}
