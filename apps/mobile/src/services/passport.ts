// i18n-check: bilingual-inline
/**
 * Travel passport (S14): the traveller's own check-ins, the 64 districts, and
 * what they add up to: districts, divisions, countries, the monthly streak
 * and badges. A check-in made within 5 km of the place is marked verified by
 * the server (check_in RPC); the client cannot set that itself.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { Lang } from '@/i18n';
import { supabase } from '@/lib/supabase';

import { useSession } from './auth';
import type { Destination } from './destinations';
import { quickPosition } from './sos';

export type Visit = { destinationId: string; visitedOn: string; verified: boolean };
export type District = { slug: string; name: { bn: string; en: string }; division: { bn: string; en: string } };

export function useVisits() {
  const session = useSession();
  const uid = session?.user.id;
  return useQuery({
    queryKey: ['visits', uid],
    enabled: !!uid,
    queryFn: async (): Promise<Visit[]> => {
      const { data, error } = await supabase.from('place_visits').select('destination_id, visited_on, verified').order('visited_on', { ascending: false });
      if (error) throw error;
      return (data ?? []).map((v) => ({ destinationId: v.destination_id, visitedOn: v.visited_on, verified: v.verified }));
    },
  });
}

export function useDistricts() {
  return useQuery({
    queryKey: ['districts'],
    staleTime: Infinity,
    queryFn: async (): Promise<District[]> => {
      const { data, error } = await supabase.from('districts').select('slug, name_bn, name_en, division_bn, division_en').order('name_en');
      if (error) throw error;
      return (data ?? []).map((d) => ({ slug: d.slug, name: { bn: d.name_bn, en: d.name_en }, division: { bn: d.division_bn, en: d.division_en } }));
    },
  });
}

/** Check in at a place. Sends the current position when allowed, so the server can verify it. */
export function useCheckIn() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (destinationId: string) => {
      const pos = await quickPosition();
      const { data, error } = await supabase.rpc('check_in', { p_destination: destinationId, p_lat: pos?.lat ?? null, p_lng: pos?.lng ?? null });
      if (error) throw error;
      return data as { verified: boolean };
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['visits'] }),
  });
}

export function useRemoveVisit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (destinationId: string) => {
      const { error } = await supabase.from('place_visits').delete().eq('destination_id', destinationId);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['visits'] }),
  });
}

/** Months in a row (up to this month or last month) with at least one check-in. */
function monthStreak(dates: string[]) {
  const months = new Set(dates.map((d) => d.slice(0, 7)));
  const key = (y: number, m: number) => `${y}-${String(m + 1).padStart(2, '0')}`;
  const now = new Date();
  let y = now.getFullYear();
  let m = now.getMonth();
  if (!months.has(key(y, m))) {
    m -= 1;
    if (m < 0) [y, m] = [y - 1, 11];
  }
  let n = 0;
  while (months.has(key(y, m))) {
    n++;
    m -= 1;
    if (m < 0) [y, m] = [y - 1, 11];
  }
  return n;
}

export type PassportStats = {
  places: Destination[];
  districts: Set<string>;
  divisions: Set<string>;
  countries: number;
  streak: number;
  byCategory: Record<string, number>;
};

export function passportStats(visits: Visit[], items: Destination[], districts: District[]): PassportStats {
  const byId = new Map(items.filter((d) => d.id).map((d) => [d.id!, d]));
  const places = visits.map((v) => byId.get(v.destinationId)).filter((d): d is Destination => !!d);
  const divisionOf = new Map(districts.map((d) => [d.slug, d.division.en]));
  const dset = new Set(places.map((p) => p.districtSlug).filter((s): s is string => !!s));
  const byCategory: Record<string, number> = {};
  for (const p of places) for (const c of p.categories) byCategory[c] = (byCategory[c] ?? 0) + 1;
  return {
    places,
    districts: dset,
    divisions: new Set([...dset].map((s) => divisionOf.get(s)).filter((s): s is string => !!s)),
    countries: new Set(places.map((p) => p.countryCode ?? 'BD')).size,
    streak: monthStreak(visits.map((v) => v.visitedOn)),
    byCategory,
  };
}

export type BadgeKey = 'hills' | 'sea' | 'report' | 'divisions' | 'history' | 'islands' | 'tea' | 'leader' | 'districts';

export type Badge = { key: BadgeKey; label: string; how: string; color: string; have: number; need: number; earned: boolean };

const BADGES: { key: BadgeKey; color: string; need: number; label: { bn: string; en: string }; how: { bn: string; en: string } }[] = [
  { key: 'hills', color: '#CDE84A', need: 3, label: { bn: 'পাহাড়প্রেমী', en: 'Hill lover' }, how: { bn: '৩টি পাহাড়ি জায়গায় চেক-ইন করুন', en: 'Check in at 3 hill places' } },
  { key: 'sea', color: '#8FD0F5', need: 1, label: { bn: 'সমুদ্রের ডাক', en: 'Call of the sea' }, how: { bn: 'যেকোনো সমুদ্রসৈকতে চেক-ইন করুন', en: 'Check in at any beach' } },
  { key: 'report', color: '#FFB020', need: 1, label: { bn: 'প্রথম রিপোর্ট', en: 'First report' }, how: { bn: 'কমিউনিটিতে প্রথম রিপোর্ট দিন', en: 'Post your first community report' } },
  { key: 'divisions', color: '#B9E4C9', need: 8, label: { bn: '৮ বিভাগ', en: '8 divisions' }, how: { bn: 'আটটি বিভাগেই অন্তত একবার যান', en: 'Visit all eight divisions' } },
  {
    key: 'history',
    color: '#F6C99A',
    need: 3,
    label: { bn: 'ইতিহাস খোঁজক', en: 'History seeker' },
    how: { bn: '৩টি ঐতিহাসিক জায়গায় চেক-ইন করুন', en: 'Check in at 3 historic places' },
  },
  { key: 'islands', color: '#8FD0F5', need: 1, label: { bn: 'দ্বীপের মানুষ', en: 'Islander' }, how: { bn: 'যেকোনো দ্বীপে চেক-ইন করুন', en: 'Check in on any island' } },
  { key: 'tea', color: '#CDE84A', need: 1, label: { bn: 'চা-প্রেমী', en: 'Tea lover' }, how: { bn: 'একটি চা-বাগানে চেক-ইন করুন', en: 'Check in at a tea garden' } },
  { key: 'leader', color: '#FFB020', need: 1, label: { bn: 'দলনেতা', en: 'Group leader' }, how: { bn: 'একটি গ্রুপ ট্রিপ তৈরি করুন', en: 'Create a group trip' } },
  { key: 'districts', color: '#D9DF3E', need: 10, label: { bn: '১০ জেলা', en: '10 districts' }, how: { bn: '১০টি জেলায় চেক-ইন করুন', en: 'Check in in 10 districts' } },
];

/** Badge progress from real activity, earned ones first. */
export function badges(stats: PassportStats, extra: { reports: number; groupsLed: number }, lang: Lang): Badge[] {
  const have: Record<BadgeKey, number> = {
    hills: stats.byCategory.hills ?? 0,
    sea: stats.byCategory.sea ?? 0,
    report: extra.reports,
    divisions: stats.divisions.size,
    history: stats.byCategory.history ?? 0,
    islands: stats.byCategory.islands ?? 0,
    tea: stats.byCategory.tea ?? 0,
    leader: extra.groupsLed,
    districts: stats.districts.size,
  };
  return BADGES.map((b) => ({
    key: b.key,
    color: b.color,
    need: b.need,
    label: b.label[lang],
    how: b.how[lang],
    have: Math.min(have[b.key], b.need),
    earned: have[b.key] >= b.need,
  })).sort((a, b) => Number(b.earned) - Number(a.earned));
}

/** Reports the user has posted and group trips they own, for badges. */
export function useActivityCounts() {
  const session = useSession();
  const uid = session?.user.id;
  return useQuery({
    queryKey: ['activity-counts', uid],
    enabled: !!uid,
    queryFn: async () => {
      const [posts, groups] = await Promise.all([
        supabase.from('community_posts').select('id', { count: 'exact', head: true }).eq('author_id', uid!),
        supabase.from('trips').select('id', { count: 'exact', head: true }).eq('owner_id', uid!).eq('is_group', true).is('deleted_at', null),
      ]);
      return { reports: posts.count ?? 0, groupsLed: groups.count ?? 0 };
    },
  });
}
