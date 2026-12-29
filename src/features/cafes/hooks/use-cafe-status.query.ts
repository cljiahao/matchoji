'use client';

import { useQuery } from '@tanstack/react-query';

import { createClient } from '@/integrations/supabase/client';

import { findCafeBySlug } from '../api/cafes-search';

// A drink's page hands the log flow only its café's name, so whether that café is still awaiting
// approval is looked up. No slug, no query.
export function useCafeStatus(slug: string | undefined) {
  const { data } = useQuery({
    queryKey: ['cafe-status', slug],
    queryFn: async () => (slug ? await findCafeBySlug(createClient(), slug) : null),
    enabled: slug !== undefined,
    retry: 1,
  });
  return data?.status;
}
