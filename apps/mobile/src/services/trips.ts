/** Trips, itinerary and packing (S07, S08, Trips tab). RLS scopes everything to trip members. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { supabase } from '@/lib/supabase';
import { usePrefs, type Companions, type Interest } from '@/store/prefs';

import { useSession } from './auth';
import type { PlanItem } from './starterPlan';

export type TripSummary = {
  id: string;
  title: string;
  start_date: string | null;
  end_date: string | null;
  party_size: number;
  plan_source: 'draft' | 'ai' | 'manual';
  is_group?: boolean;
  destination: { slug: string } | null;
};

export type TripDetail = TripSummary & {
  companions: string | null;
  origin: string | null;
  budget_bdt: number | null;
  wishes: string | null;
  items: (PlanItem & { id: string; sort_order: number })[];
  packing: { id: string; label: string; packed: boolean; sort_order: number }[];
  memberCount: number;
};

export function useMyTrips() {
  const session = useSession();
  return useQuery({
    queryKey: ['trips', session?.user.id],
    enabled: !!session,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('trips')
        .select('id, title, start_date, end_date, party_size, plan_source, is_group, destination:destinations(slug)')
        .is('deleted_at', null)
        .order('start_date', { ascending: true, nullsFirst: false });
      if (error) throw error;
      return data as unknown as TripSummary[];
    },
  });
}

export function useTrip(id: string | undefined) {
  const session = useSession();
  return useQuery({
    queryKey: ['trip', id],
    enabled: !!session && !!id,
    queryFn: async (): Promise<TripDetail> => {
      const [trip, items, packing, members] = await Promise.all([
        supabase
          .from('trips')
          .select('id, title, start_date, end_date, party_size, plan_source, companions, origin, budget_bdt, wishes, destination:destinations(slug)')
          .eq('id', id!)
          .single(),
        supabase
          .from('itinerary_items')
          .select('id, title, description, item_date, start_time, kind, sort_order')
          .eq('trip_id', id!)
          .order('item_date')
          .order('sort_order'),
        supabase.from('trip_packing_items').select('id, label, packed, sort_order').eq('trip_id', id!).order('sort_order'),
        supabase.from('trip_members').select('user_id', { count: 'exact', head: true }).eq('trip_id', id!).eq('membership_status', 'accepted'),
      ]);
      for (const r of [trip, items, packing, members]) if (r.error) throw r.error;
      return {
        ...(trip.data as unknown as TripSummary),
        ...(trip.data as object),
        items: (items.data ?? []).map((i) => ({ ...i, start_time: i.start_time?.slice(0, 5) ?? undefined })),
        packing: packing.data ?? [],
        memberCount: members.count ?? 1,
      } as TripDetail;
    },
  });
}

export type NewTrip = {
  title: string;
  start_date: string;
  end_date: string;
  destination_id?: string;
  party_size: number;
  companions: string;
  origin: string;
  budget_bdt?: number;
  wishes?: string;
  plan_source: 'draft' | 'ai' | 'manual';
};

export type AiPlanRequest = {
  slug: string;
  start_date: string;
  days: number;
  people: number;
  companions: string;
  origin: string;
  budget_bdt?: number;
  wishes?: string;
  lang: 'bn' | 'en';
};

/**
 * Ask the ai-trip-plan Edge Function (Groq, server-side) for an itinerary.
 * Returns null when AI is unavailable or the daily limit is reached, so the
 * caller can fall back to the rules-based starter draft.
 */
export async function requestAiPlan(
  req: AiPlanRequest,
): Promise<{ items: PlanItem[]; packing: string[] } | { failed: 'quota' | 'unavailable' }> {
  try {
    const { data, error } = await supabase.functions.invoke('ai-trip-plan', { body: req });
    if (error) {
      const status = (error as { context?: { status?: number } }).context?.status;
      return { failed: status === 429 ? 'quota' : 'unavailable' };
    }
    if (!Array.isArray(data?.items) || data.items.length === 0) return { failed: 'unavailable' };
    return { items: data.items as PlanItem[], packing: Array.isArray(data.packing) ? data.packing : [] };
  } catch {
    return { failed: 'unavailable' };
  }
}

export function useCreatePlannedTrip() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { trip: NewTrip; items: PlanItem[]; packing: string[] }) => {
      const { data, error } = await supabase.rpc('create_planned_trip', input);
      if (error) throw error;
      return data as string;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['trips'] }),
  });
}

export function useTogglePacked(tripId: string) {
  const qc = useQueryClient();
  const key = ['trip', tripId];
  return useMutation({
    mutationFn: async ({ id, packed }: { id: string; packed: boolean }) => {
      const { error } = await supabase.from('trip_packing_items').update({ packed }).eq('id', id);
      if (error) throw error;
    },
    onMutate: async ({ id, packed }) => {
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<TripDetail>(key);
      if (prev) qc.setQueryData<TripDetail>(key, { ...prev, packing: prev.packing.map((p) => (p.id === id ? { ...p, packed } : p)) });
      return { prev };
    },
    onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(key, ctx.prev),
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  });
}

/**
 * Keep onboarding preferences and user_preferences in step.
 * Local edits made while signed out win; otherwise the server copy is loaded.
 */
export function usePrefsSync() {
  const session = useSession();
  const userId = session?.user.id;
  useEffect(() => {
    if (!userId) return;
    const { dirty, interests, companions, markSynced, setFromServer } = usePrefs.getState();
    (async () => {
      if (dirty) {
        const { error } = await supabase.from('user_preferences').update({ interests, companions }).eq('user_id', userId);
        if (!error) markSynced();
      } else {
        const { data } = await supabase.from('user_preferences').select('interests, companions').eq('user_id', userId).single();
        if (data && (data.interests?.length || data.companions)) {
          setFromServer({ interests: data.interests as Interest[], companions: data.companions as Companions | null });
        }
      }
    })();
  }, [userId]);

  // Later edits while signed in: push them (debounced) as they happen.
  useEffect(() => {
    if (!userId) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsub = usePrefs.subscribe((s) => {
      if (!s.dirty) return;
      clearTimeout(timer);
      timer = setTimeout(async () => {
        const { interests, companions, markSynced } = usePrefs.getState();
        const { error } = await supabase.from('user_preferences').update({ interests, companions }).eq('user_id', userId);
        if (!error) markSynced();
      }, 800);
    });
    return () => {
      clearTimeout(timer);
      unsub();
    };
  }, [userId]);
}
