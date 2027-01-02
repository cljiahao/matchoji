import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/integrations/supabase/database.types';
import { selectIn } from '@/integrations/supabase/select-in';

import type { CafePhoto } from '../types';
import { emptyOrThrow } from './cafes-service';

type Client = SupabaseClient<Database>;

// Cafés without a photo are left out of the map, and so is every café while the table is missing.
export async function listCafePhotos(
  supabase: Client,
  cafeIds: string[]
): Promise<Map<string, CafePhoto>> {
  const { data, error } = await selectIn(cafeIds, (batch) =>
    supabase.from('cafe_photos').select('cafe_id, path, credit').in('cafe_id', batch)
  );
  const rows = error ? emptyOrThrow(error, []) : data;
  return new Map(
    rows.map((r) => [
      r.cafe_id,
      {
        url: supabase.storage.from('product-images').getPublicUrl(r.path).data.publicUrl,
        credit: r.credit,
      },
    ])
  );
}
