/**
 * Travel-safety news: recent Bangladesh headlines that affect travel, read and
 * tagged by the travel-news Edge Function (category, severity, districts,
 * places, short Bangla/English rewrite + advice). The same story from several
 * outlets is folded into one "story" with all its sources.
 */
import { useQuery } from '@tanstack/react-query';

import type { Lang } from '@/i18n';
import { supabase, supabaseConfigured } from '@/lib/supabase';

export type NewsSeverity = 'info' | 'warn' | 'alert';
export type NewsCategory = 'violence' | 'unrest' | 'disaster' | 'restriction' | 'transport' | 'crime' | 'health' | 'other';

export type NewsItem = {
  id: string;
  url: string;
  source: string | null;
  published_at: string;
  category: NewsCategory;
  severity: NewsSeverity;
  district_slugs: string[];
  place_slugs: string[];
  headline_bn: string;
  headline_en: string;
  summary_bn: string;
  summary_en: string;
  advice_bn: string | null;
  advice_en: string | null;
};

export type Story = {
  id: string;
  severity: NewsSeverity;
  category: NewsCategory;
  districts: string[];
  places: string[];
  publishedAt: string;
  lead: NewsItem;
  sources: { name: string; url: string }[];
};

const RANK: Record<NewsSeverity, number> = { info: 0, warn: 1, alert: 2 };

export function useTravelNews() {
  return useQuery({
    queryKey: ['travel-news'],
    enabled: supabaseConfigured,
    staleTime: 10 * 60_000,
    refetchInterval: 15 * 60_000,
    retry: 1,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke('travel-news', { method: 'GET' });
      if (error) throw error;
      const items = (data?.items ?? []) as NewsItem[];
      return { items, stories: toStories(items), refreshedAt: (data?.refreshedAt as string | null) ?? null, fetchedAt: Date.now() };
    },
  });
}

const key = (x: string[]) => [...x].sort().join(',');

/** Fold the same story from different outlets: same category and districts within 36 hours. */
export function toStories(items: NewsItem[]): Story[] {
  const out: Story[] = [];
  const sorted = [...items].sort((a, b) => b.published_at.localeCompare(a.published_at));
  for (const it of sorted) {
    const t = Date.parse(it.published_at);
    const same = out.find(
      (s) =>
        s.category === it.category &&
        key(s.districts) === key(it.district_slugs) &&
        it.district_slugs.length > 0 &&
        Math.abs(Date.parse(s.publishedAt) - t) < 36 * 3_600_000,
    );
    const src = { name: it.source ?? new URL(it.url).hostname.replace(/^www\./, ''), url: it.url };
    if (same) {
      if (!same.sources.some((x) => x.name === src.name)) same.sources.push(src);
      for (const p of it.place_slugs) if (!same.places.includes(p)) same.places.push(p);
      if (RANK[it.severity] > RANK[same.severity]) {
        same.severity = it.severity;
        same.lead = it;
      }
      continue;
    }
    out.push({
      id: it.id,
      severity: it.severity,
      category: it.category,
      districts: it.district_slugs,
      places: [...it.place_slugs],
      publishedAt: it.published_at,
      lead: it,
      sources: [src],
    });
  }
  // Most severe first, then newest.
  return out.sort((a, b) => RANK[b.severity] - RANK[a.severity] || b.publishedAt.localeCompare(a.publishedAt));
}

/** District → worst current severity (warn/alert only, last 72 hours). */
export function districtRisk(stories: Story[] | undefined) {
  const m = new Map<string, NewsSeverity>();
  const since = Date.now() - 72 * 3_600_000;
  for (const s of stories ?? []) {
    if (s.severity === 'info' || Date.parse(s.publishedAt) < since) continue;
    for (const d of s.districts) if (!m.has(d) || RANK[s.severity] > RANK[m.get(d)!]) m.set(d, s.severity);
  }
  return m;
}

/** Stories about a place: named in the story, or in the same district. */
export function storiesFor(stories: Story[] | undefined, place: { slug: string; districtSlug: string | null }) {
  return (stories ?? []).filter((s) => s.places.includes(place.slug) || (place.districtSlug != null && s.districts.includes(place.districtSlug)));
}

export const headline = (s: Story, lang: Lang) => (lang === 'bn' ? s.lead.headline_bn : s.lead.headline_en);
export const summary = (s: Story, lang: Lang) => (lang === 'bn' ? s.lead.summary_bn : s.lead.summary_en);
export const advice = (s: Story, lang: Lang) => (lang === 'bn' ? s.lead.advice_bn : s.lead.advice_en);
