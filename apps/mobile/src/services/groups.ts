/**
 * Group trips (S15–S20). Everything is scoped by RLS to accepted members; the
 * live parts (chat, votes, locations, roll calls) refresh over Supabase Realtime.
 */
import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import * as Location from 'expo-location';
import { useEffect, useSyncExternalStore } from 'react';

import type { AvatarId, AvatarRef } from '@/components/ui';
import type { Lang } from '@/i18n';
import { supabase } from '@/lib/supabase';

import { useSession } from './auth';

const AVATARS: AvatarId[] = ['av-1', 'av-2', 'av-3', 'av-4', 'av-5', 'av-6', 'av-7', 'av-8', 'av-9'];
const avatarOf = (path: string | null | undefined, seed: string): AvatarRef => {
  if (path) return path;
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) | 0;
  return AVATARS[Math.abs(h) % AVATARS.length];
};

// Each subscription gets its own channel: supabase-js reuses a channel with the same
// name, and adding listeners to an already-joined channel throws.
let channelSeq = 0;

/**
 * Invalidate a query whenever rows of `table` for this trip change. `filterColumn`
 * null listens to the whole table (votes, acks, marks have no trip_id); Realtime
 * only delivers rows RLS lets this user read, so that is the user's own groups.
 */
export function useLive(table: string, tripId: string | undefined, key: QueryKey, filterColumn: string | null = 'trip_id') {
  const qc = useQueryClient();
  const k = JSON.stringify(key);
  useEffect(() => {
    if (!tripId) return;
    const ch = supabase
      .channel(`${table}:${tripId}:${k}:${++channelSeq}`)
      .on('postgres_changes', { event: '*', schema: 'public', table, ...(filterColumn ? { filter: `${filterColumn}=eq.${tripId}` } : {}) }, () =>
        qc.invalidateQueries({ queryKey: JSON.parse(k) }),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(ch);
    };
  }, [table, tripId, k, filterColumn, qc]);
}

// ── Groups & members ──────────────────────────────────────────

export type Member = {
  userId: string;
  name: string;
  avatar: AvatarRef;
  role: 'owner' | 'leader' | 'member';
  phone: string | null;
};

export type Group = {
  id: string;
  title: string;
  startDate: string | null;
  endDate: string | null;
  inviteCode: string | null;
  status: 'planning' | 'active' | 'completed' | 'cancelled';
  destination: { slug: string; name_bn: string; name_en: string; lat: number | null; lng: number | null } | null;
  members: Member[];
  myRole: Member['role'] | null;
};

const GROUP_SELECT =
  'id, title, start_date, end_date, invite_code, status, destination:destinations(slug, name_bn, name_en), trip_members(user_id, role, membership_status, contact_phone, profile:profiles(display_name, avatar_path))';

type GroupRow = {
  id: string;
  title: string;
  start_date: string | null;
  end_date: string | null;
  invite_code: string | null;
  status: Group['status'];
  destination: { slug: string; name_bn: string; name_en: string } | null;
  trip_members: {
    user_id: string;
    role: Member['role'];
    membership_status: string;
    contact_phone: string | null;
    profile: { display_name: string; avatar_path: string | null } | null;
  }[];
};

function toGroup(r: GroupRow, me: string | undefined, coords?: Record<string, { lat: number; lng: number }>): Group {
  const members = r.trip_members
    .filter((m) => m.membership_status === 'accepted')
    .map((m) => ({
      userId: m.user_id,
      name: m.profile?.display_name ?? '—',
      avatar: avatarOf(m.profile?.avatar_path, m.user_id),
      role: m.role,
      phone: m.contact_phone,
    }))
    .sort((a, b) => ['owner', 'leader', 'member'].indexOf(a.role) - ['owner', 'leader', 'member'].indexOf(b.role));
  const c = r.destination ? coords?.[r.destination.slug] : undefined;
  return {
    id: r.id,
    title: r.title,
    startDate: r.start_date,
    endDate: r.end_date,
    inviteCode: r.invite_code,
    status: r.status,
    destination: r.destination ? { ...r.destination, lat: c?.lat ?? null, lng: c?.lng ?? null } : null,
    members,
    myRole: members.find((m) => m.userId === me)?.role ?? null,
  };
}

async function destinationCoords() {
  const { data } = await supabase.from('destination_cards').select('slug, lat, lng');
  return Object.fromEntries((data ?? []).map((d) => [d.slug, { lat: d.lat, lng: d.lng }]));
}

export function useGroups() {
  const session = useSession();
  return useQuery({
    queryKey: ['groups', session?.user.id],
    enabled: !!session,
    queryFn: async () => {
      const [{ data, error }, coords] = await Promise.all([
        supabase.from('trips').select(GROUP_SELECT).eq('is_group', true).is('deleted_at', null).order('start_date', { ascending: true, nullsFirst: false }),
        destinationCoords(),
      ]);
      if (error) throw error;
      return (data as unknown as GroupRow[]).map((r) => toGroup(r, session?.user.id, coords));
    },
  });
}

export function useGroup(id: string | undefined) {
  const session = useSession();
  const q = useQuery({
    queryKey: ['group', id],
    enabled: !!session && !!id,
    queryFn: async () => {
      const [{ data, error }, coords] = await Promise.all([supabase.from('trips').select(GROUP_SELECT).eq('id', id!).single(), destinationCoords()]);
      if (error) throw error;
      return toGroup(data as unknown as GroupRow, session?.user.id, coords);
    },
  });
  useLive('trip_members', id, ['group', id]);
  return q;
}

export const isLeader = (g: Group | undefined) => g?.myRole === 'owner' || g?.myRole === 'leader';

export function useCreateGroup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: { title: string; destinationSlug: string; start: string; end: string }) => {
      const { data, error } = await supabase.rpc('create_group_trip', {
        p_title: p.title,
        p_destination_slug: p.destinationSlug,
        p_start: p.start,
        p_end: p.end,
      });
      if (error) throw error;
      return data as { id: string; code: string };
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['groups'] });
      qc.invalidateQueries({ queryKey: ['trips'] });
    },
  });
}

export function useJoinGroup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (code: string) => {
      const { data, error } = await supabase.rpc('join_group_by_code', { p_code: code });
      if (error) throw new Error(error.code === 'P0002' ? 'not_found' : error.message);
      return data as string;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['groups'] });
      qc.invalidateQueries({ queryKey: ['trips'] });
    },
  });
}

export function useSetRole(tripId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: 'leader' | 'member' }) => {
      const { error } = await supabase.from('trip_members').update({ role }).match({ trip_id: tripId, user_id: userId });
      if (error) throw error;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['group', tripId] });
      void qc.invalidateQueries({ queryKey: ['groups'] });
    },
  });
}

export function useSharePhone(tripId: string) {
  const session = useSession();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (phone: string | null) => {
      const { error } = await supabase.from('trip_members').update({ contact_phone: phone }).match({ trip_id: tripId, user_id: session!.user.id });
      if (error) throw error;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['group', tripId] });
      void qc.invalidateQueries({ queryKey: ['groups'] });
    },
  });
}

export const inviteLink = (code: string) => `https://terrava.app/j/${code}`;

// ── Chat ──────────────────────────────────────────────────────

export type Message = {
  id: string;
  userId: string;
  kind: 'text' | 'photo' | 'meeting' | 'announcement';
  body: string | null;
  photoUrls: string[];
  meetingPlace: string | null;
  meetingAt: string | null;
  meetingLat: number | null;
  meetingLng: number | null;
  pinned: boolean;
  createdAt: string;
  acks: string[];
};

export function useMessages(tripId: string | undefined) {
  const session = useSession();
  const key = ['messages', tripId];
  const q = useQuery({
    queryKey: key,
    enabled: !!session && !!tripId,
    queryFn: async (): Promise<Message[]> => {
      const { data, error } = await supabase
        .from('trip_messages')
        .select('id, user_id, kind, body, photo_paths, meeting_place, meeting_at, meeting_lat, meeting_lng, pinned, created_at, acks:trip_message_acks(user_id)')
        .eq('trip_id', tripId!)
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) throw error;
      const paths = data.flatMap((m) => m.photo_paths as string[]);
      const signed = paths.length ? (await supabase.storage.from('trips').createSignedUrls(paths, 3600)).data ?? [] : [];
      const url = new Map(signed.map((s) => [s.path, s.signedUrl]));
      return data.reverse().map((m) => ({
        id: m.id,
        userId: m.user_id,
        kind: m.kind,
        body: m.body,
        photoUrls: (m.photo_paths as string[]).map((p) => url.get(p)).filter((u): u is string => !!u),
        meetingPlace: m.meeting_place,
        meetingAt: m.meeting_at,
        meetingLat: m.meeting_lat,
        meetingLng: m.meeting_lng,
        pinned: m.pinned,
        createdAt: m.created_at,
        acks: (m.acks as { user_id: string }[]).map((a) => a.user_id),
      }));
    },
  });
  useLive('trip_messages', tripId, key);
  useLive('trip_message_acks', tripId, key, null);
  return q;
}

async function uploadTripPhoto(tripId: string, uri: string, mime: string) {
  const ext = mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : 'jpg';
  const path = `${tripId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const body = await (await fetch(uri)).arrayBuffer();
  const { error } = await supabase.storage.from('trips').upload(path, body, { contentType: mime });
  if (error) throw error;
  return path;
}

export function useSendMessage(tripId: string) {
  const session = useSession();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (m: {
      kind?: Message['kind'];
      body?: string;
      photos?: { uri: string; mime: string }[];
      meetingPlace?: string;
      meetingAt?: string;
      meetingLat?: number;
      meetingLng?: number;
    }) => {
      const photo_paths = m.photos?.length ? await Promise.all(m.photos.map((p) => uploadTripPhoto(tripId, p.uri, p.mime))) : [];
      const { error } = await supabase.from('trip_messages').insert({
        trip_id: tripId,
        user_id: session!.user.id,
        kind: m.kind ?? (photo_paths.length ? 'photo' : 'text'),
        body: m.body?.trim() || null,
        photo_paths,
        meeting_place: m.meetingPlace ?? null,
        meeting_at: m.meetingAt ?? null,
        meeting_lat: m.meetingLat ?? null,
        meeting_lng: m.meetingLng ?? null,
      });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['messages', tripId] }),
  });
}

export function usePin(tripId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, pinned }: { id: string; pinned: boolean }) => {
      if (pinned) await supabase.from('trip_messages').update({ pinned: false }).eq('trip_id', tripId).eq('pinned', true);
      const { error } = await supabase.from('trip_messages').update({ pinned }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['messages', tripId] }),
  });
}

export function useAck(tripId: string) {
  const session = useSession();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ messageId, on }: { messageId: string; on: boolean }) => {
      const q = on
        ? supabase.from('trip_message_acks').delete().match({ message_id: messageId, user_id: session!.user.id })
        : supabase.from('trip_message_acks').insert({ message_id: messageId, user_id: session!.user.id });
      const { error } = await q;
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['messages', tripId] }),
  });
}

// ── Polls ─────────────────────────────────────────────────────

export type Poll = {
  id: string;
  question: string;
  closed: boolean;
  options: { id: string; label: string; votes: number }[];
  total: number;
  myOption: string | null;
};

export function usePolls(tripId: string | undefined) {
  const session = useSession();
  const key = ['polls', tripId];
  const q = useQuery({
    queryKey: key,
    enabled: !!session && !!tripId,
    queryFn: async (): Promise<Poll[]> => {
      const { data, error } = await supabase
        .from('trip_polls')
        .select('id, question, closed, created_at, options:trip_poll_options(id, label, sort_order), votes:trip_poll_votes(user_id, option_id)')
        .eq('trip_id', tripId!)
        .order('created_at', { ascending: false })
        .limit(5);
      if (error) throw error;
      return data.map((p) => {
        const votes = p.votes as { user_id: string; option_id: string }[];
        return {
          id: p.id,
          question: p.question,
          closed: p.closed,
          options: (p.options as { id: string; label: string; sort_order: number }[])
            .sort((a, b) => a.sort_order - b.sort_order)
            .map((o) => ({ id: o.id, label: o.label, votes: votes.filter((v) => v.option_id === o.id).length })),
          total: votes.length,
          myOption: votes.find((v) => v.user_id === session?.user.id)?.option_id ?? null,
        };
      });
    },
  });
  useLive('trip_polls', tripId, key);
  useLive('trip_poll_votes', tripId, key, null);
  return q;
}

export function useVote(tripId: string) {
  const session = useSession();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ pollId, optionId }: { pollId: string; optionId: string }) => {
      const { error } = await supabase
        .from('trip_poll_votes')
        .upsert({ poll_id: pollId, user_id: session!.user.id, option_id: optionId }, { onConflict: 'poll_id,user_id' });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['polls', tripId] }),
  });
}

export function useCreatePoll(tripId: string) {
  const session = useSession();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ question, options }: { question: string; options: string[] }) => {
      const { data, error } = await supabase
        .from('trip_polls')
        .insert({ trip_id: tripId, question: question.trim(), created_by: session!.user.id })
        .select('id')
        .single();
      if (error) throw error;
      const { error: e2 } = await supabase
        .from('trip_poll_options')
        .insert(options.map((label, i) => ({ poll_id: data.id, label: label.trim(), sort_order: i })));
      if (e2) {
        // No half-made polls: an option-less poll would show up empty in the hub.
        await supabase.from('trip_polls').delete().eq('id', data.id);
        throw e2;
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['polls', tripId] }),
  });
}

// ── Live locations ────────────────────────────────────────────

export type MemberLocation = { userId: string; lat: number; lng: number; updatedAt: string };

export function useMemberLocations(tripId: string | undefined) {
  const session = useSession();
  const key = ['locations', tripId];
  const q = useQuery({
    queryKey: key,
    enabled: !!session && !!tripId,
    refetchInterval: 60_000,
    queryFn: async (): Promise<MemberLocation[]> => {
      const { data, error } = await supabase.from('trip_member_locations').select('user_id, lat, lng, updated_at').eq('trip_id', tripId!);
      if (error) throw error;
      // A fix older than 15 minutes is not "live" (the app was closed); leave it off the map.
      const fresh = Date.now() - 15 * 60_000;
      return data.filter((r) => new Date(r.updated_at).getTime() >= fresh).map((r) => ({ userId: r.user_id, lat: r.lat, lng: r.lng, updatedAt: r.updated_at }));
    },
  });
  useLive('trip_member_locations', tripId, key);
  return q;
}

export async function shareLocation(tripId: string, userId: string, lat: number, lng: number, accuracy?: number | null) {
  return supabase
    .from('trip_member_locations')
    .upsert({ trip_id: tripId, user_id: userId, lat, lng, accuracy_m: accuracy ?? null, updated_at: new Date().toISOString() }, { onConflict: 'trip_id,user_id' });
}

// One foreground watcher per trip while the app is open (consent is per trip, per session).
const watchers = new Map<string, Location.LocationSubscription>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
export function useIsSharing(tripId: string | undefined) {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => !!tripId && watchers.has(tripId),
  );
}

/** Starts sharing; resolves to an error code if permission is refused or the trip window is closed. */
export async function startSharing(tripId: string, userId: string): Promise<'ok' | 'denied' | 'window' | 'error'> {
  if (watchers.has(tripId)) return 'ok';
  const perm = await Location.requestForegroundPermissionsAsync();
  if (perm.status !== 'granted') return 'denied';
  try {
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    const { error } = await shareLocation(tripId, userId, pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy);
    if (error) return error.code === '42501' || /row-level|window/i.test(error.message) ? 'window' : 'error';
    const sub = await Location.watchPositionAsync({ accuracy: Location.Accuracy.Balanced, timeInterval: 30_000, distanceInterval: 40 }, (p) => {
      void shareLocation(tripId, userId, p.coords.latitude, p.coords.longitude, p.coords.accuracy);
    });
    watchers.set(tripId, sub);
    emit();
    return 'ok';
  } catch {
    return 'error';
  }
}

export async function stopSharing(tripId: string, userId: string) {
  watchers.get(tripId)?.remove();
  watchers.delete(tripId);
  emit();
  return supabase.from('trip_member_locations').delete().match({ trip_id: tripId, user_id: userId });
}

/** Metres between two points (haversine). */
export function metres(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

// ── Roll calls & safety check-ins ─────────────────────────────

export type RollCall = { id: string; kind: 'roll' | 'safety'; label: string; createdAt: string; closedAt: string | null; marked: string[] };

export function useRollCalls(tripId: string | undefined) {
  const session = useSession();
  const key = ['rolls', tripId];
  const q = useQuery({
    queryKey: key,
    enabled: !!session && !!tripId,
    queryFn: async (): Promise<RollCall[]> => {
      const { data, error } = await supabase
        .from('trip_roll_calls')
        .select('id, kind, label, created_at, closed_at, marks:trip_roll_marks(user_id)')
        .eq('trip_id', tripId!)
        .order('created_at', { ascending: false })
        .limit(10);
      if (error) throw error;
      return data.map((r) => ({
        id: r.id,
        kind: r.kind,
        label: r.label,
        createdAt: r.created_at,
        closedAt: r.closed_at,
        marked: (r.marks as { user_id: string }[]).map((m) => m.user_id),
      }));
    },
  });
  useLive('trip_roll_calls', tripId, key);
  useLive('trip_roll_marks', tripId, key, null);
  return q;
}

export function useStartRoll(tripId: string) {
  const session = useSession();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ kind, label }: { kind: 'roll' | 'safety'; label: string }) => {
      await supabase.from('trip_roll_calls').update({ closed_at: new Date().toISOString() }).eq('trip_id', tripId).eq('kind', kind).is('closed_at', null);
      const { error } = await supabase.from('trip_roll_calls').insert({ trip_id: tripId, kind, label, created_by: session!.user.id });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['rolls', tripId] }),
  });
}

export function useMark(tripId: string) {
  const session = useSession();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ rollId, userId, on }: { rollId: string; userId?: string; on: boolean }) => {
      const who = userId ?? session!.user.id;
      const q = on
        ? supabase.from('trip_roll_marks').delete().match({ roll_call_id: rollId, user_id: who })
        : supabase.from('trip_roll_marks').insert({ roll_call_id: rollId, user_id: who, marked_by: session!.user.id });
      const { error } = await q;
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['rolls', tripId] }),
  });
}

export function useCloseRoll(tripId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (rollId: string) => {
      const { error } = await supabase.from('trip_roll_calls').update({ closed_at: new Date().toISOString() }).eq('id', rollId);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['rolls', tripId] }),
  });
}

export function useArchiveGroup(tripId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (archived: boolean) => {
      const { error } = await supabase.from('trips').update({ status: archived ? 'completed' : 'planning' }).eq('id', tripId);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['group', tripId] });
      qc.invalidateQueries({ queryKey: ['groups'] });
    },
  });
}

// ── Expenses ──────────────────────────────────────────────────

export type Expense = { id: string; label: string; amount: number; paidBy: string; createdAt: string };

export function useExpenses(tripId: string | undefined) {
  const session = useSession();
  const key = ['expenses', tripId];
  return useQuery({
    queryKey: key,
    enabled: !!session && !!tripId,
    queryFn: async () => {
      const [ex, st] = await Promise.all([
        supabase.from('trip_expenses').select('id, label, amount_bdt, paid_by, created_at').eq('trip_id', tripId!).order('created_at', { ascending: false }),
        supabase.from('trip_settlements').select('from_user, to_user, amount_bdt').eq('trip_id', tripId!),
      ]);
      if (ex.error) throw ex.error;
      return {
        expenses: ex.data.map((e) => ({ id: e.id, label: e.label, amount: Number(e.amount_bdt), paidBy: e.paid_by, createdAt: e.created_at })) as Expense[],
        settlements: (st.data ?? []).map((s) => ({ from: s.from_user, to: s.to_user, amount: Number(s.amount_bdt) })),
      };
    },
  });
}

/** Equal split: each member's balance (+ = is owed, − = owes). */
export function balances(members: Member[], expenses: Expense[], settlements: { from: string; to: string; amount: number }[]) {
  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const share = members.length ? total / members.length : 0;
  const bal = new Map(members.map((m) => [m.userId, -share]));
  expenses.forEach((e) => bal.set(e.paidBy, (bal.get(e.paidBy) ?? 0) + e.amount));
  settlements.forEach((s) => {
    bal.set(s.from, (bal.get(s.from) ?? 0) + s.amount);
    bal.set(s.to, (bal.get(s.to) ?? 0) - s.amount);
  });
  return { total, share, bal };
}

export function useAddExpense(tripId: string) {
  const session = useSession();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ label, amount, paidBy }: { label: string; amount: number; paidBy?: string }) => {
      const { error } = await supabase.from('trip_expenses').insert({
        trip_id: tripId,
        label: label.trim(),
        amount_bdt: amount,
        paid_by: paidBy ?? session!.user.id,
        created_by: session!.user.id,
      });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['expenses', tripId] }),
  });
}

export function useRecordPayment(tripId: string) {
  const session = useSession();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ from, amount }: { from: string; amount: number }) => {
      const { error } = await supabase.from('trip_settlements').insert({ trip_id: tripId, from_user: from, to_user: session!.user.id, amount_bdt: amount });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['expenses', tripId] }),
  });
}

// ── AI discussion summary ─────────────────────────────────────

export function useGroupSummary(tripId: string | undefined) {
  const session = useSession();
  return useQuery({
    queryKey: ['group-summary', tripId],
    enabled: !!session && !!tripId,
    queryFn: async () => {
      const { data } = await supabase.from('trip_ai_summaries').select('bullets, updated_at').eq('trip_id', tripId!).maybeSingle();
      return data ? { bullets: data.bullets as string[], updatedAt: data.updated_at as string } : null;
    },
  });
}

export function useRefreshSummary(tripId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (lang: Lang) => {
      const { error } = await supabase.functions.invoke('ai-group-summary', { body: { trip_id: tripId, lang } });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['group-summary', tripId] }),
  });
}

// ── Album ─────────────────────────────────────────────────────

export function useAlbum(tripId: string | undefined) {
  const session = useSession();
  return useQuery({
    queryKey: ['album', tripId],
    enabled: !!session && !!tripId,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from('trips').list(tripId!, { limit: 200, sortBy: { column: 'created_at', order: 'desc' } });
      if (error) throw error;
      const paths = data.filter((f) => f.id).map((f) => `${tripId}/${f.name}`);
      if (!paths.length) return [];
      const { data: signed } = await supabase.storage.from('trips').createSignedUrls(paths, 3600);
      return (signed ?? []).map((s) => s.signedUrl).filter(Boolean) as string[];
    },
  });
}

// ── Group SOS (S18) ───────────────────────────────────────────

export type GroupSos = { id: string; userId: string; tripId: string; lat: number | null; lng: number | null; createdAt: string };

/** Active SOS events from other members of my groups (RLS limits rows to my trips). */
export function useGroupSos() {
  const session = useSession();
  const qc = useQueryClient();
  const uid = session?.user.id;
  const q = useQuery({
    queryKey: ['group-sos', uid],
    enabled: !!uid,
    refetchInterval: 120_000,
    queryFn: async (): Promise<GroupSos[]> => {
      const since = new Date(Date.now() - 6 * 3600_000).toISOString();
      const { data, error } = await supabase
        .from('sos_events')
        .select('id, user_id, trip_id, lat, lng, created_at')
        .eq('status', 'active')
        .not('trip_id', 'is', null)
        .neq('user_id', uid!)
        .gte('created_at', since)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data.map((r) => ({ id: r.id, userId: r.user_id, tripId: r.trip_id!, lat: r.lat, lng: r.lng, createdAt: r.created_at }));
    },
  });
  useEffect(() => {
    if (!uid) return;
    const ch = supabase
      .channel(`group-sos:${uid}:${++channelSeq}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sos_events' }, () => qc.invalidateQueries({ queryKey: ['group-sos', uid] }))
      .subscribe();
    return () => {
      void supabase.removeChannel(ch);
    };
  }, [uid, qc]);
  return q;
}

export function useSosEvent(id: string | undefined) {
  const session = useSession();
  return useQuery({
    queryKey: ['sos-event', id],
    enabled: !!session && !!id,
    refetchInterval: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase.from('sos_events').select('id, user_id, trip_id, lat, lng, accuracy_m, status, created_at').eq('id', id!).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

/** Sign-out: stop every GPS watcher and remove this user's shared positions. */
export async function stopAllSharing(userId: string) {
  watchers.forEach((w) => w.remove());
  watchers.clear();
  emit();
  await supabase.from('trip_member_locations').delete().eq('user_id', userId);
}
