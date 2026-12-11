// i18n-check: bilingual-inline (Bangla and English are written side by side here; not passed through t())
/**
 * Home feed data that is not destinations: live safety alerts, the next public
 * holiday (with a "take one day off" bridge), and community reports.
 * All read from Supabase; each falls back to an empty/neutral state offline.
 */
import { useQuery } from '@tanstack/react-query';

import type { AvatarRef } from '@/components/ui';
import { toBanglaDigits, type Lang } from '@/i18n';
import { supabase, supabaseConfigured } from '@/lib/supabase';

// ── Safety alerts ─────────────────────────────────────────────

export type SafetyAlert = {
  id: string;
  severity: 'info' | 'warn' | 'alert';
  topic: string;
  destinationId: string | null;
  title: { bn: string; en: string };
  body: { bn: string; en: string } | null;
  source: string;
  startsAt: string;
};

const SEVERITY_RANK = { alert: 0, warn: 1, info: 2 } as const;

export function useSafetyAlerts(limit = 5) {
  return useQuery({
    queryKey: ['safety-alerts', limit],
    enabled: supabaseConfigured,
    staleTime: 2 * 60_000,
    queryFn: async (): Promise<SafetyAlert[]> => {
      const { data, error } = await supabase
        .from('safety_alerts')
        .select('id, severity, topic, destination_id, title_bn, title_en, body_bn, body_en, source, starts_at')
        .order('starts_at', { ascending: false })
        .limit(limit);
      if (error) throw error;
      if (!data) return [];
      return data
        .map((r) => ({
          id: r.id,
          severity: r.severity,
          topic: r.topic,
          destinationId: r.destination_id,
          title: { bn: r.title_bn, en: r.title_en },
          body: r.body_bn && r.body_en ? { bn: r.body_bn, en: r.body_en } : null,
          source: r.source,
          startsAt: r.starts_at,
        }))
        // the most serious first; the design leads with the big amber card
        .sort((a, b) => SEVERITY_RANK[a.severity as SafetyAlert['severity']] - SEVERITY_RANK[b.severity as SafetyAlert['severity']]);
    },
  });
}

// ── Holidays ──────────────────────────────────────────────────

export type Holiday = { day: string; name: { bn: string; en: string }; tentative: boolean };

export type HolidayPlan = {
  holiday: Holiday;
  /** Consecutive days shown as tiles, ISO dates. */
  days: { iso: string; off: 'holiday' | 'weekend' | 'leave' }[];
  /** Working day(s) to take off to make the long break; empty if none needed. */
  leave: string[];
};

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (s: string, n: number) => {
  const d = new Date(`${s}T00:00:00`);
  d.setDate(d.getDate() + n);
  return iso(d);
};
/** Bangladesh weekend: Friday and Saturday. */
const isWeekend = (s: string) => [5, 6].includes(new Date(`${s}T00:00:00`).getDay());

/** Longest break around the holiday if you take at most one working day off. */
export function planHoliday(holiday: Holiday, all: Holiday[]): HolidayPlan {
  const holidaySet = new Set(all.map((h) => h.day));
  const isOff = (s: string, extra: Set<string>) => holidaySet.has(s) || isWeekend(s) || extra.has(s);
  const span = (extra: Set<string>) => {
    let a = holiday.day;
    let b = holiday.day;
    while (isOff(addDays(a, -1), extra)) a = addDays(a, -1);
    while (isOff(addDays(b, 1), extra)) b = addDays(b, 1);
    return [a, b] as const;
  };
  const len = ([a, b]: readonly [string, string]) => Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86_400_000) + 1;

  let best = { range: span(new Set()), leave: [] as string[] };
  for (const cand of [-1, 1].map((dir) => addDays(dir < 0 ? best.range[0] : best.range[1], dir))) {
    const range = span(new Set([cand]));
    if (len(range) > len(best.range) + 1) best = { range, leave: [cand] };
  }
  const days: HolidayPlan['days'] = [];
  for (let s = best.range[0]; s <= best.range[1]; s = addDays(s, 1)) {
    days.push({ iso: s, off: best.leave.includes(s) ? 'leave' : holidaySet.has(s) ? 'holiday' : 'weekend' });
  }
  return { holiday, days, leave: best.leave };
}

export function useNextHoliday() {
  return useQuery({
    queryKey: ['holidays'],
    enabled: supabaseConfigured,
    staleTime: 60 * 60_000,
    queryFn: async (): Promise<HolidayPlan | null> => {
      const today = iso(new Date());
      const { data, error } = await supabase
        .from('holidays')
        .select('day, name_bn, name_en, tentative')
        .eq('country_code', 'BD')
        .gte('day', addDays(today, -7))
        .order('day')
        .limit(40);
      if (error || !data?.length) return null;
      const all: Holiday[] = data.map((r) => ({ day: r.day, name: { bn: r.name_bn, en: r.name_en }, tentative: r.tentative }));
      const next = all.find((h) => h.day >= today);
      return next ? planHoliday(next, all) : null;
    },
  });
}

const BN_WEEKDAY = ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র', 'শনি'];
const EN_WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const BN_WEEKDAY_FULL = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];
const EN_WEEKDAY_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const weekday = (s: string, lang: Lang, full = false) => {
  const d = new Date(`${s}T00:00:00`).getDay();
  return full ? (lang === 'bn' ? BN_WEEKDAY_FULL : EN_WEEKDAY_FULL)[d] : (lang === 'bn' ? BN_WEEKDAY : EN_WEEKDAY)[d];
};

/** "বৃহস্পতিবার ছুটি নিলে টানা ৪ দিন" / "Take Thursday off for 4 days in a row". */
export function holidayHeadline(plan: HolidayPlan, lang: Lang) {
  const n = plan.days.length;
  if (plan.leave.length) {
    const day = weekday(plan.leave[0], lang, true);
    return lang === 'bn' ? `${day} ছুটি নিলে টানা ${toBanglaDigits(String(n))} দিন` : `Take ${day} off for ${n} days in a row`;
  }
  if (n > 1) return lang === 'bn' ? `টানা ${toBanglaDigits(String(n))} দিনের ছুটি` : `${n} days off in a row`;
  return lang === 'bn' ? 'এক দিনের ছুটি' : 'A one-day holiday';
}

// ── Community ─────────────────────────────────────────────────

export type CommunityPost = {
  id: string;
  body: string;
  photoUrl: string | null;
  status: 'pending' | 'verified' | 'disputed';
  confirmCount: number;
  likeCount: number;
  createdAt: string;
  isMine: boolean;
  author: { name: string; avatar: AvatarRef };
  destination: { slug: string; name: { bn: string; en: string } } | null;
};

export function useCommunityFeed(limit = 20, destinationId?: string) {
  return useQuery({
    queryKey: ['community', limit, destinationId ?? null],
    enabled: supabaseConfigured,
    staleTime: 60_000,
    queryFn: async (): Promise<CommunityPost[]> => {
      const { data, error } = await supabase.rpc('community_feed', { p_limit: limit, p_destination: destinationId ?? null });
      if (error) throw error;
      if (!data) return [];
      return (data as Record<string, never>[]).map((r) => ({
        id: r.id,
        body: r.body,
        photoUrl: r.photo_path ? supabase.storage.from('community').getPublicUrl(r.photo_path).data.publicUrl : null,
        status: r.status,
        confirmCount: r.confirm_count,
        likeCount: r.like_count,
        createdAt: r.created_at,
        isMine: !!r.is_mine,
        author: { name: r.author_name, avatar: r.author_avatar || (`av-${(Math.abs([...String(r.author_name ?? '')].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7)) % 9) + 1}` as AvatarRef) },
        destination: r.destination_slug ? { slug: r.destination_slug, name: { bn: r.destination_name_bn, en: r.destination_name_en } } : null,
      }));
    },
  });
}
