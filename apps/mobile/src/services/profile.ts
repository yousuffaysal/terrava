/** The signed-in traveller's profile row (display name, avatar, home area). */
import { useQuery } from '@tanstack/react-query';

import type { AvatarId } from '@/components/ui';
import { supabase } from '@/lib/supabase';

import { useSession } from './auth';

export type Profile = {
  id: string;
  displayName: string;
  avatar: AvatarId;
  homeArea: string | null;
  createdAt: string;
};

const AVATARS = ['av-1', 'av-2', 'av-3', 'av-4', 'av-5', 'av-6', 'av-7', 'av-8', 'av-9'] as const;

export function useProfile() {
  const session = useSession();
  const uid = session?.user.id;
  return useQuery({
    queryKey: ['profile', uid],
    enabled: !!uid,
    staleTime: 10 * 60_000,
    queryFn: async (): Promise<Profile | null> => {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, display_name, avatar_path, home_area, created_at')
        .eq('id', uid!)
        .maybeSingle();
      if (error || !data) return null;
      // avatar_path holds one of the bundled avatar ids until photo upload exists.
      const avatar = (AVATARS as readonly string[]).includes(data.avatar_path ?? '') ? (data.avatar_path as AvatarId) : 'av-1';
      return { id: data.id, displayName: data.display_name, avatar, homeArea: data.home_area, createdAt: data.created_at };
    },
  });
}

/** First word of the display name ("রাফি আহমেদ" → "রাফি"). */
export const firstName = (name: string | undefined) => name?.trim().split(/\s+/)[0] ?? '';
