/**
 * Travel assistant (S13). Questions go to the `ai-assistant` Edge Function
 * (Groq, server-side only); history is read back from `assistant_messages`.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { Lang } from '@/i18n';
import { supabase } from '@/lib/supabase';

import { toIsoDate } from './starterPlan';

import { useSession } from './auth';
import { useMyTrips } from './trips';

export type ChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  checklist: string[] | null;
  /** Destination slugs the answer is about (shown as a map + cards). */
  places?: string[];
  suggestions?: string[];
  createdAt: string;
};

export function useAssistantHistory() {
  const session = useSession();
  return useQuery({
    queryKey: ['assistant', session?.user.id],
    enabled: !!session,
    staleTime: Infinity,
    queryFn: async (): Promise<ChatMessage[]> => {
      const { data, error } = await supabase
        .from('assistant_messages')
        .select('id, role, content, checklist, places, created_at')
        .order('created_at', { ascending: false })
        .limit(40);
      if (error) throw error;
      return data
        .reverse()
        .map((r) => ({
          id: r.id,
          role: r.role,
          content: r.content,
          checklist: (r.checklist as string[] | null) ?? null,
          places: (r.places as string[] | null) ?? [],
          createdAt: r.created_at,
        }));
    },
  });
}

export type AskError = 'quota' | 'unavailable' | 'signin';

export function useAskAssistant() {
  const session = useSession();
  const qc = useQueryClient();
  const key = ['assistant', session?.user.id];
  return useMutation({
    mutationFn: async ({ message, lang, destinationSlug }: { message: string; lang: Lang; destinationSlug?: string }) => {
      const { data, error } = await supabase.functions.invoke('ai-assistant', {
        body: { message, lang, destination_slug: destinationSlug },
      });
      if (error) {
        const status = (error as { context?: { status?: number } }).context?.status;
        const reason: AskError = status === 429 ? 'quota' : status === 401 ? 'signin' : 'unavailable';
        throw new Error(reason);
      }
      return data as { reply: string; checklist: string[]; suggestions: string[]; places?: string[] };
    },
    // Show the question at once; the answer is appended when it arrives.
    onMutate: ({ message }) => {
      const prev = qc.getQueryData<ChatMessage[]>(key) ?? [];
      qc.setQueryData<ChatMessage[]>(key, [
        ...prev,
        { id: `local-${Date.now()}`, role: 'user', content: message, checklist: null, createdAt: new Date().toISOString() },
      ]);
    },
    // A failed question leaves the chat as it was (the retry button sends it again).
    onError: () => {
      const prev = qc.getQueryData<ChatMessage[]>(key) ?? [];
      const last = prev[prev.length - 1];
      if (last?.role === 'user' && last.id.startsWith('local-')) qc.setQueryData<ChatMessage[]>(key, prev.slice(0, -1));
    },
    onSuccess: (data) => {
      const prev = qc.getQueryData<ChatMessage[]>(key) ?? [];
      qc.setQueryData<ChatMessage[]>(key, [
        ...prev,
        {
          id: `local-${Date.now()}-a`,
          role: 'assistant',
          content: data.reply,
          checklist: data.checklist.length ? data.checklist : null,
          places: data.places ?? [],
          suggestions: data.suggestions,
          createdAt: new Date().toISOString(),
        },
      ]);
    },
  });
}

/** Clear the traveller's chat history. */
export function useClearAssistant() {
  const session = useSession();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('assistant_messages').delete().eq('user_id', session!.user.id);
      if (error) throw error;
    },
    onSuccess: () => qc.setQueryData(['assistant', session?.user.id], []),
  });
}

/** Add checklist items to the next upcoming trip's packing list. */
export function useAddToPacking() {
  const session = useSession();
  const trips = useMyTrips();
  const qc = useQueryClient();
  const today = toIsoDate(new Date()); // local (Dhaka) date, not UTC
  const next = (trips.data ?? []).find((t) => (t.end_date ?? t.start_date ?? '9999') >= today) ?? null;
  const mutation = useMutation({
    mutationFn: async (labels: string[]) => {
      if (!session || !next) throw new Error('no_trip');
      const { data: existing } = await supabase.from('trip_packing_items').select('label, sort_order').eq('trip_id', next.id);
      const have = new Set((existing ?? []).map((r) => r.label.trim()));
      const start = Math.max(0, ...(existing ?? []).map((r) => r.sort_order)) + 1;
      const rows = labels
        .map((l) => l.trim().slice(0, 80))
        .filter((l) => l && !have.has(l))
        .map((label, i) => ({ trip_id: next.id, label, sort_order: start + i, created_by: session.user.id }));
      if (rows.length) {
        const { error } = await supabase.from('trip_packing_items').insert(rows);
        if (error) throw error;
      }
      return rows.length;
    },
    onSuccess: () => {
      if (next) qc.invalidateQueries({ queryKey: ['trip', next.id] });
    },
  });
  return { ...mutation, trip: next };
}
