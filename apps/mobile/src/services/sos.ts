/**
 * S10 SOS: trusted contacts (max 5, own rows only) and SOS events. An event is
 * linked to the group trip that is on now, so its members get the S18 alert.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Location from 'expo-location';
import { Linking, Platform } from 'react-native';

import type { AvatarId } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { addDays, toIsoDate } from '@/services/starterPlan';

import { useSession } from './auth';
import type { Group } from './groups';

export type Contact = { id: string; name: string; phone: string; relation: string | null; avatar: AvatarId };

const AVATARS: AvatarId[] = ['av-5', 'av-6', 'av-2', 'av-8', 'av-3'];
const avatarFor = (i: number): AvatarId => AVATARS[i % AVATARS.length];

export function useContacts() {
  const session = useSession();
  return useQuery({
    queryKey: ['contacts', session?.user.id],
    enabled: !!session,
    queryFn: async (): Promise<Contact[]> => {
      const { data, error } = await supabase.from('emergency_contacts').select('id, name, phone, relation').order('sort_order').order('created_at');
      if (error) throw error;
      return data.map((c, i) => ({ ...c, avatar: avatarFor(i) }));
    },
  });
}

export function useAddContact() {
  const session = useSession();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (c: { name: string; phone: string; relation?: string }) => {
      const { error } = await supabase
        .from('emergency_contacts')
        .insert({ user_id: session!.user.id, name: c.name.trim(), phone: c.phone.trim(), relation: c.relation?.trim() || null });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['contacts'] }),
  });
}

export function useRemoveContact() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('emergency_contacts').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['contacts'] }),
  });
}

/** The group trip running now (the day before start to the day after end), if any. */
export function activeGroup(groups: Group[] | undefined, today = toIsoDate(new Date())) {
  return (groups ?? []).find(
    (g) => g.status !== 'completed' && g.status !== 'cancelled' && g.startDate && addDays(g.startDate, -1) <= today && today <= addDays(g.endDate ?? g.startDate, 1),
  );
}

/** Best position we can get quickly: last known (≤10 min) else a fresh fix, 8 s at most. */
export async function quickPosition() {
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== 'granted') return null;
    const last = await Location.getLastKnownPositionAsync({ maxAge: 10 * 60_000 });
    const pos =
      last ??
      (await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
        new Promise<null>((r) => setTimeout(() => r(null), 8000)),
      ]));
    return pos ? { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy ?? null } : null;
  } catch {
    return null;
  }
}

export async function recordSos(userId: string, tripId: string | null, pos: { lat: number; lng: number; accuracy: number | null } | null) {
  const { data, error } = await supabase
    .from('sos_events')
    .insert({ user_id: userId, trip_id: tripId, lat: pos?.lat ?? null, lng: pos?.lng ?? null, accuracy_m: pos?.accuracy ?? null, status: 'active' })
    .select('id')
    .single();
  if (error) throw error;
  return data.id as string;
}

export async function endSos(id: string, status: 'cancelled' | 'resolved') {
  return supabase.from('sos_events').update({ status, ended_at: new Date().toISOString() }).eq('id', id);
}

/**
 * Opens the phone dialer on 999. iOS shows its own "Call 999?" confirmation
 * (apps can't skip it); Android opens the dialer with 999 filled in.
 */
export async function call999() {
  try {
    await Linking.openURL('tel:999');
  } catch {
    // Some iOS builds only accept telprompt:; Android may lack a dialer app (tablets).
    await Linking.openURL(Platform.OS === 'ios' ? 'telprompt:999' : 'tel:999').catch(() => {});
  }
}

export const mapsLink = (lat: number, lng: number) => `https://maps.google.com/?q=${lat.toFixed(5)},${lng.toFixed(5)}`;

/** Opens the SMS composer to all contacts with the message filled in; the traveller taps send. */
export function smsContacts(phones: string[], body: string) {
  const to = phones.map((p) => p.replace(/[\s-]/g, '')).join(',');
  return Linking.openURL(`sms:${to}${Platform.OS === 'ios' ? '&' : '?'}body=${encodeURIComponent(body)}`);
}
