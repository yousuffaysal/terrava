/**
 * Destination catalogue. Screens use the hooks here, never Supabase directly
 * (TRD §6.3). Reads the `destination_cards` view; if the network or backend is
 * unavailable it falls back to the bundled copy so discovery still works offline.
 */
import { useQuery } from '@tanstack/react-query';
import type { ImageSource } from 'expo-image';

import type { Status } from '@/components/ui';
import seed from '@/data/destinations.seed.json';
import { destinationImages } from '@/data/images';
import type { Lang } from '@/i18n';
import { supabase, supabaseConfigured } from '@/lib/supabase';

export type ConditionLevel = 'normal' | 'caution' | 'warning' | 'closed';

export type Destination = {
  /** Database id; undefined when showing the bundled offline copy. */
  id?: string;
  slug: string;
  name: { bn: string; en: string };
  region: { bn: string; en: string } | null;
  short: { bn: string; en: string };
  lat: number;
  lng: number;
  bestMonths: number[];
  hiddenGem: boolean;
  categories: string[];
  condition: {
    level: ConditionLevel;
    label: { bn: string; en: string };
    source: string | null;
    updatedAt: string | null; // ISO; null for bundled offline data
  };
  roadInfo: { bn: string; en: string } | null;
  localFood: { bn: string; en: string } | null;
  permits: { bn: string; en: string } | null;
  districtSlug: string | null;
  /** Wikipedia article the description came from (CC BY-SA), if imported. */
  textSource: { bn: string | null; en: string | null } | null;
  countryCode: string | null;
  /** Photo from Storage (Wikimedia Commons, credited). Null when none is stored. */
  cover: {
    uri: string;
    credit: string | null;
    licence: string | null;
    sourceUrl: string | null;
  } | null;
};

type Row = {
  id?: string;
  slug: string;
  name_bn: string;
  name_en: string;
  region_bn: string | null;
  region_en: string | null;
  short_description_bn: string;
  short_description_en: string;
  lat: number;
  lng: number;
  best_months: number[];
  hidden_gem: boolean;
  categories: string[];
  condition_level: ConditionLevel;
  condition_label_bn: string;
  condition_label_en: string;
  condition_source: string | null;
  condition_updated_at?: string;
  condition_hours_ago?: number; // bundled seed only
  road_info_bn: string | null;
  road_info_en: string | null;
  local_food_bn: string | null;
  local_food_en: string | null;
  permits_bn: string | null;
  permits_en: string | null;
  cover_path?: string | null;
  district_slug?: string | null;
  text_source_en?: string | null;
  text_source_bn?: string | null;
  country_code?: string | null;
  cover_credit?: string | null;
  cover_licence?: string | null;
  cover_source_url?: string | null;
};

const storageBase = `${process.env.EXPO_PUBLIC_SUPABASE_URL ?? ''}/storage/v1/object/public/destinations/`;

const pair = (bn: string | null, en: string | null) => (bn && en ? { bn, en } : null);

function fromRow(r: Row): Destination {
  return {
    id: r.id,
    slug: r.slug,
    name: { bn: r.name_bn, en: r.name_en },
    region: pair(r.region_bn, r.region_en),
    short: { bn: r.short_description_bn, en: r.short_description_en },
    lat: r.lat,
    lng: r.lng,
    bestMonths: r.best_months ?? [],
    hiddenGem: r.hidden_gem,
    categories: r.categories ?? [],
    condition: {
      level: r.condition_level,
      label: { bn: r.condition_label_bn, en: r.condition_label_en },
      source: r.condition_source,
      // The bundled seed has no real timestamp; never present it as fresh.
      updatedAt: r.condition_updated_at ?? null,
    },
    roadInfo: pair(r.road_info_bn, r.road_info_en),
    localFood: pair(r.local_food_bn, r.local_food_en),
    permits: pair(r.permits_bn, r.permits_en),
    districtSlug: r.district_slug ?? null,
    textSource: r.text_source_en || r.text_source_bn ? { bn: r.text_source_bn ?? null, en: r.text_source_en ?? null } : null,
    countryCode: r.country_code ?? null,
    cover: r.cover_path
      ? {
          uri: storageBase + r.cover_path,
          credit: r.cover_credit ?? null,
          licence: r.cover_licence ?? null,
          sourceUrl: r.cover_source_url ?? null,
        }
      : null,
  };
}

export const bundledDestinations: Destination[] = (seed as Row[]).map(fromRow);

async function fetchDestinations(): Promise<{
  items: Destination[];
  offline: boolean;
}> {
  if (!supabaseConfigured) return { items: bundledDestinations, offline: true };
  const { data, error } = await supabase.from('destination_cards').select('*').order('name_en');
  if (error || !data?.length) return { items: bundledDestinations, offline: true };
  return { items: (data as Row[]).map(fromRow), offline: false };
}

export function useDestinations() {
  return useQuery({
    queryKey: ['destinations'],
    queryFn: fetchDestinations,
    staleTime: 5 * 60_000,
    // Show bundled data instantly; replace with server data when it arrives.
    placeholderData: { items: bundledDestinations, offline: true },
  });
}

export function useDestination(slug: string | undefined) {
  const q = useDestinations();
  return { ...q, destination: q.data?.items.find((d) => d.slug === slug) };
}

// ── Presentation helpers ──────────────────────────────────────

/** The design's own photo when there is one, otherwise the stored Commons photo. */
export function photoOf(d: Pick<Destination, 'slug' | 'cover'> | undefined): ImageSource | undefined {
  if (!d) return undefined;
  return destinationImages[d.slug] ?? (d.cover ? { uri: d.cover.uri } : undefined);
}

/** Photo for a place known only by slug (trips, groups). */
export function usePhotoForSlug() {
  const { data } = useDestinations();
  return (slug: string | undefined) => (slug ? photoOf(data?.items.find((d) => d.slug === slug) ?? { slug, cover: null }) : undefined);
}

/** Credit line for a stored photo: "Author · Wikimedia Commons · CC BY-SA 4.0". */
export function photoCredit(d: Destination | undefined) {
  if (!d?.cover || destinationImages[d.slug]) return null;
  return [d.cover.credit, d.cover.licence].filter(Boolean).join(' · ');
}

export const pick = (v: { bn: string; en: string }, lang: Lang) => v[lang];

export function conditionStatus(level: ConditionLevel): Status {
  return level === 'normal' ? 'ok' : level === 'caution' ? 'warn' : 'alert';
}

const R = 6371;
/** Straight-line distance in km. Travel time needs a routing provider (TRD §11), not built yet. */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}

export function isInSeason(d: Destination, month = new Date().getMonth() + 1) {
  return d.bestMonths.includes(month);
}
