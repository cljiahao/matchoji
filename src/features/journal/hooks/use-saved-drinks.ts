'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { useSession, useSignInPrompt } from '@/features/auth';
import { createClient } from '@/integrations/supabase/client';

import { addSavedDrink, listSavedDrinkIds, removeSavedDrink } from '../api/drink-wishlist-service';

const EMPTY: string[] = [];

// Every save button on a page shares one cache entry of saved ids.
export function useSavedDrinkToggle(drinkId: string) {
  const { session, isLoading: sessionLoading } = useSession();
  const promptSignIn = useSignInPrompt();
  const queryClient = useQueryClient();
  const userId = session?.user.id;
  const key = ['drink-wishlist', userId];

  const query = useQuery({
    queryKey: key,
    queryFn: () => listSavedDrinkIds(createClient(), userId as string),
    enabled: Boolean(userId),
  });
  const saved = (query.data ?? EMPTY).includes(drinkId);

  const mutation = useMutation({
    mutationFn: (save: boolean) =>
      save
        ? addSavedDrink(createClient(), userId as string, drinkId)
        : removeSavedDrink(createClient(), userId as string, drinkId),
    // Cancel first: a still-running initial fetch would otherwise land after the optimistic
    // value and flip the toggle back.
    onMutate: async (save) => {
      await queryClient.cancelQueries({ queryKey: key });
      queryClient.setQueryData<string[]>(key, (current = []) =>
        save ? [...new Set([drinkId, ...current])] : current.filter((id) => id !== drinkId)
      );
    },
    // Undoes only this drink: restoring a snapshot would also undo another button's save.
    onError: (_error, save) => {
      queryClient.setQueryData<string[]>(key, (current = []) =>
        save ? current.filter((id) => id !== drinkId) : [...new Set([drinkId, ...current])]
      );
      toast.error('Could not update your list. Try again.');
    },
  });

  function toggle() {
    if (sessionLoading) return;
    if (!userId) {
      promptSignIn({ reason: 'Sign in to save drinks you want to try.' });
      return;
    }
    mutation.mutate(!saved);
  }

  return {
    saved,
    // False until the saved ids are known, when "not saved" would be a guess.
    loaded: query.isSuccess,
    toggle,
    // Until the saved ids arrive a tap could add what is already there.
    pending: sessionLoading || (Boolean(userId) && query.isPending),
  };
}
