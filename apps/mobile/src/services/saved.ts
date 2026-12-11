/** Saved destinations ("যেতে চাই" wishlist). Requires sign-in; RLS limits rows to the owner. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase';

import { useSession } from './auth';

export function useSavedIds() {
  const session = useSession();
  return useQuery({
    queryKey: ['saved', session?.user.id],
    enabled: !!session,
    queryFn: async () => {
      const { data, error } = await supabase.from('saved_destinations').select('destination_id');
      if (error) throw error;
      return new Set(data.map((r) => r.destination_id as string));
    },
  });
}

export function useToggleSaved() {
  const session = useSession();
  const qc = useQueryClient();
  const key = ['saved', session?.user.id];
  return useMutation({
    mutationFn: async ({ destinationId, saved }: { destinationId: string; saved: boolean }) => {
      if (!session) throw new Error('not signed in');
      const q = saved
        ? supabase.from('saved_destinations').delete().eq('destination_id', destinationId)
        : supabase.from('saved_destinations').insert({ user_id: session.user.id, destination_id: destinationId });
      const { error } = await q;
      if (error) throw error;
    },
    // Optimistic: flip the heart immediately, roll back on failure.
    onMutate: async ({ destinationId, saved }) => {
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<Set<string>>(key);
      const next = new Set(prev);
      if (saved) next.delete(destinationId);
      else next.add(destinationId);
      qc.setQueryData(key, next);
      return { prev };
    },
    onError: (_e, _v, ctx) => qc.setQueryData(key, ctx?.prev),
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  });
}
