'use client';

import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

import { useSession, useSignInPrompt } from '@/features/auth';
import { createClient } from '@/integrations/supabase/client';

import { addSavedDrink, listSavedDrinkIds, removeSavedDrink } from '../api/drink-wishlist-service';

const EMPTY: string[] = [];
// What this browser has saved or taken off since loading, so that a list restored by going back
// does not show a removed drink as still saved. `listedAt` is when the server made the newest list
// seen here, and each change keeps it: a list made later knows better than the change does. Both
// sides of that comparison are server times, so the browser's clock never matters.
interface Changes {
  listedAt: number;
  drinks: Record<string, { saved: boolean; listedAt: number }>;
}

const NO_CHANGES: Changes = { listedAt: 0, drinks: {} };

const idsKey = (userId: string | undefined) => ['drink-wishlist', userId];
const changesKey = (userId: string | undefined) => ['drink-wishlist-changes', userId];

function noteList(client: QueryClient, userId: string, listedAt: number) {
  client.setQueryData<Changes>(changesKey(userId), (current = NO_CHANGES) => ({
    ...current,
    listedAt: Math.max(current.listedAt, listedAt),
  }));
}

function noteChange(client: QueryClient, userId: string | undefined, id: string, saved: boolean) {
  client.setQueryData<Changes>(changesKey(userId), (current = NO_CHANGES) => ({
    ...current,
    drinks: { ...current.drinks, [id]: { saved, listedAt: current.listedAt } },
  }));
}

const write = (userId: string, drinkId: string, save: boolean) =>
  save
    ? addSavedDrink(createClient(), userId, drinkId)
    : removeSavedDrink(createClient(), userId, drinkId);

const failed = () => toast.error('Could not update your list. Try again.');

function useSaver() {
  const { session, isLoading: sessionLoading } = useSession();
  const promptSignIn = useSignInPrompt();
  const userId = session?.user.id;

  function asUser(action: () => void) {
    if (sessionLoading) return;
    if (!userId) {
      promptSignIn({ reason: 'Sign in to save drinks you want to try.' });
      return;
    }
    action();
  }

  return { userId, sessionLoading, asUser };
}

// Every save button on a page shares one cache entry of saved ids.
export function useSavedDrinkToggle(drinkId: string) {
  const { userId, sessionLoading, asUser } = useSaver();
  const queryClient = useQueryClient();
  const key = idsKey(userId);

  const query = useQuery({
    queryKey: key,
    queryFn: () => listSavedDrinkIds(createClient(), userId as string),
    enabled: Boolean(userId),
  });
  const saved = (query.data ?? EMPTY).includes(drinkId);

  const mutation = useMutation({
    mutationFn: (save: boolean) => write(userId as string, drinkId, save),
    // Cancel first: a still-running initial fetch would otherwise land after the optimistic
    // value and flip the toggle back.
    onMutate: async (save) => {
      noteChange(queryClient, userId, drinkId, save);
      await queryClient.cancelQueries({ queryKey: key });
      queryClient.setQueryData<string[]>(key, (current = []) =>
        save ? [...new Set([drinkId, ...current])] : current.filter((id) => id !== drinkId)
      );
    },
    // Undoes only this drink: restoring a snapshot would also undo another button's save.
    onError: (_error, save) => {
      noteChange(queryClient, userId, drinkId, !save);
      queryClient.setQueryData<string[]>(key, (current = []) =>
        save ? current.filter((id) => id !== drinkId) : [...new Set([drinkId, ...current])]
      );
      failed();
    },
  });

  const toggle = () => asUser(() => mutation.mutate(!saved));

  return {
    saved,
    toggle,
    // Until the saved ids arrive a tap could add what is already there.
    pending: sessionLoading || (Boolean(userId) && query.isPending),
  };
}

// For a row the server listed as saved. It never waits for or trusts the fetched ids, which can
// fail to load or be older than the list, and so would turn a tap meant to remove into an add.
export function useListedDrinkToggle(drinkId: string, listedAt: number) {
  const { userId, sessionLoading, asUser } = useSaver();
  const queryClient = useQueryClient();
  const [takenOff, setTakenOff] = useState(false);
  const { data: changes = NO_CHANGES } = useQuery<Changes>({
    queryKey: changesKey(userId),
    queryFn: skipToken,
    initialData: NO_CHANGES,
    gcTime: Infinity,
  });
  const change = changes.drinks[drinkId];
  const saved = change && listedAt <= change.listedAt ? change.saved : true;

  useEffect(() => {
    if (userId) noteList(queryClient, userId, listedAt);
  }, [queryClient, userId, listedAt]);

  // Ids that never loaded stay unknown: a list built from this one drink would be wrong.
  const setSaved = (save: boolean) => {
    noteChange(queryClient, userId, drinkId, save);
    setTakenOff(!save);
    queryClient.setQueryData<string[]>(idsKey(userId), (current) => {
      if (!current) return current;
      const others = current.filter((id) => id !== drinkId);
      return save ? [drinkId, ...others] : others;
    });
  };

  const mutation = useMutation({
    mutationFn: (save: boolean) => write(userId as string, drinkId, save),
    onMutate: async (save) => {
      await queryClient.cancelQueries({ queryKey: idsKey(userId) });
      setSaved(save);
    },
    onError: (_error, save) => {
      setSaved(!save);
      failed();
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: idsKey(userId) }),
  });

  const toggle = () => asUser(() => mutation.mutate(!saved));

  return { saved, takenOff, toggle, pending: sessionLoading || mutation.isPending };
}
