/**
 * Opens the S18 group emergency screen on every member's phone when someone in
 * one of their groups presses SOS (Realtime on sos_events, filtered by RLS).
 * Each alert opens once per app session.
 */
import { router, type Href } from 'expo-router';
import { useEffect } from 'react';
import { Vibration } from 'react-native';

import { useGroupSos } from '@/services/groups';

const seen = new Set<string>();

export function GroupSosWatcher() {
  const sos = useGroupSos();
  useEffect(() => {
    const fresh = (sos.data ?? []).find((s) => !seen.has(s.id) && Date.now() - new Date(s.createdAt).getTime() < 30 * 60_000);
    (sos.data ?? []).forEach((s) => seen.add(s.id));
    if (!fresh) return;
    Vibration.vibrate([0, 500, 250, 500, 250, 500]);
    router.push({ pathname: '/group/sos/[id]', params: { id: fresh.id } } as unknown as Href);
  }, [sos.data]);
  return null;
}
