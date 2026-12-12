/**
 * Travel assistant (S13). Questions go to the `ai-assistant` Edge Function
 * (Groq, server-side only); history is read back from `assistant_messages`.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Platform } from 'react-native';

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
  /** Off-topic strikes in this chat, when this answer was a polite refusal. */
  warning?: { strikes: number; limit: number } | null;
  createdAt: string;
};

/** Why a chat was closed: too many off-topic questions, or abusive language (locked until `until`). */
export type ChatEnd = { kind: 'off_topic' } | { kind: 'abusive'; until: string | null };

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

/** Thrown when the assistant is locked after abusive language. */
export class RestrictedError extends Error {
  constructor(public until: string | null) {
    super('restricted');
  }
}

/** The current lock, if any (read on opening the chat). */
export function useAssistantLock() {
  const session = useSession();
  return useQuery({
    queryKey: ['assistant-lock', session?.user.id],
    enabled: !!session,
    queryFn: async (): Promise<string | null> => {
      const { data } = await supabase.from('assistant_moderation').select('blocked_until').maybeSingle();
      const until = data?.blocked_until ?? null;
      return until && new Date(until).getTime() > Date.now() ? until : null;
    },
  });
}

type AskReply = {
  reply: string;
  checklist: string[];
  suggestions: string[];
  places?: string[];
  warning?: { strikes: number; limit: number } | null;
  ended?: 'off_topic' | 'abusive';
  until?: string | null;
};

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
        const ctx = (error as { context?: Response }).context;
        const status = ctx?.status;
        if (status === 423) {
          const body = (await ctx?.json().catch(() => null)) as { until?: string } | null;
          throw new RestrictedError(body?.until ?? null);
        }
        const reason: AskError = status === 429 ? 'quota' : status === 401 ? 'signin' : 'unavailable';
        throw new Error(reason);
      }
      return data as AskReply;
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
    onError: (e) => {
      if (e instanceof RestrictedError) return void qc.setQueryData<ChatMessage[]>(key, []);
      const prev = qc.getQueryData<ChatMessage[]>(key) ?? [];
      const last = prev[prev.length - 1];
      if (last?.role === 'user' && last.id.startsWith('local-')) qc.setQueryData<ChatMessage[]>(key, prev.slice(0, -1));
    },
    onSuccess: (data) => {
      // The chat was closed on the server (history cleared): show it empty here too.
      if (data.ended) return void qc.setQueryData<ChatMessage[]>(key, []);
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
          warning: data.warning ?? null,
          createdAt: new Date().toISOString(),
        },
      ]);
    },
  });
}

/** Start a new chat: history cleared and off-topic strikes reset (a lock stays). */
export function useNewChat() {
  const session = useSession();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc('assistant_moderate', { p_event: 'new_chat' });
      if (error) throw error;
    },
    onSuccess: () => qc.setQueryData(['assistant', session?.user.id], []),
  });
}

/** Speech to text for voice mode: uploads a short recording, returns what was said. */
export async function transcribe(uri: string, lang: Lang): Promise<string> {
  const form = new FormData();
  if (Platform.OS === 'web') {
    const blob = await (await fetch(uri)).blob();
    form.append('file', blob, blob.type.includes('mp4') ? 'voice.m4a' : 'voice.webm');
  } else {
    form.append('file', { uri, name: 'voice.m4a', type: 'audio/m4a' } as unknown as Blob);
  }
  form.append('lang', lang);
  const { data, error } = await supabase.functions.invoke('ai-transcribe', { body: form });
  if (error) {
    const status = (error as { context?: Response }).context?.status;
    throw new Error(status === 429 ? 'quota' : 'unavailable');
  }
  return String((data as { text?: string })?.text ?? '').trim();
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
