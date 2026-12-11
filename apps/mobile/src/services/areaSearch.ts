// i18n-check: bilingual-inline
/**
 * Area search: a district, upazila, union, town or village name typed in the
 * search box is geocoded (MapTiler, OpenStreetMap data, Bangladesh only) so
 * the app can list tourist places around it, nearest first.
 */
import { useQuery } from '@tanstack/react-query';

import type { Lang } from '@/i18n';

import { distanceKm, type Destination } from './destinations';
import { norm } from './search';

const KEY = process.env.EXPO_PUBLIC_MAPTILER_KEY;

export type Area = { name: string; full: string; lat: number; lng: number; kind: 'district' | 'upazila' | 'place' };

// Administrative areas and settlements; streets, shops and addresses are skipped.
const KINDS: Record<string, Area['kind']> = {
  region: 'district',
  subregion: 'district',
  county: 'district',
  joint_municipality: 'upazila',
  municipality: 'upazila',
  municipal_district: 'upazila',
  locality: 'place',
  place: 'place',
  neighbourhood: 'place',
};

type Feature = { text?: string; place_name?: string; center: [number, number]; place_type?: string[] };

async function geocode(q: string, lang: Lang): Promise<Area | null> {
  const url = `https://api.maptiler.com/geocoding/${encodeURIComponent(q)}.json?key=${KEY}&country=bd&limit=6&language=${lang}&types=${Object.keys(KINDS).join(',')}`;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`geocode ${r.status}`);
  const j = (await r.json()) as { features?: Feature[] };
  const f = (j.features ?? []).find((x) => (x.place_type ?? []).some((t) => t in KINDS));
  if (!f) return null;
  const kind = KINDS[(f.place_type ?? []).find((t) => t in KINDS)!];
  return { name: f.text ?? q, full: f.place_name ?? f.text ?? q, lat: f.center[1], lng: f.center[0], kind };
}

/** The area a query names, or null. Waits for 2+ letters; cached per query. */
export function useArea(query: string, lang: Lang) {
  const q = norm(query);
  return useQuery({
    queryKey: ['area', q, lang],
    enabled: !!KEY && q.length >= 2,
    staleTime: 24 * 60 * 60_000,
    retry: 0,
    queryFn: () => geocode(q, lang),
  });
}

/** Places within `radiusKm` of an area (wider for districts), nearest first. */
export function placesNear(area: Area, items: Destination[], radiusKm?: number) {
  const r = radiusKm ?? (area.kind === 'district' ? 70 : 45);
  return items
    .map((d) => ({ d, km: distanceKm(area, d) }))
    .filter((x) => x.km <= r)
    .sort((a, b) => a.km - b.km);
}
