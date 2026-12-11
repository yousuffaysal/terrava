/**
 * The traveller's current position. Asks for foreground permission once; if it
 * is refused or unavailable (web, simulator) the app says so and works from
 * Dhaka for distances, without pretending that is where the person is.
 */
import * as Location from 'expo-location';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { create } from 'zustand';

import { useLangStore, type Lang } from '@/i18n';

export type Coords = { lat: number; lng: number };

/** Fallback for distances when location is off: central Dhaka. */
export const DHAKA: Coords = { lat: 23.8103, lng: 90.4125 };

type LocState = {
  coords: Coords;
  /** Locality from reverse geocoding in the app language, e.g. "Siddhirganj, Narayanganj". null = unknown. */
  place: string | null;
  /** The same name in both languages, so switching language doesn't need a new lookup. */
  placeNames: Record<Lang, string> | null;
  status: 'idle' | 'asking' | 'granted' | 'denied' | 'unavailable';
  updatedAt: number | null;
};

export const useLocationStore = create<LocState>(() => ({ coords: DHAKA, place: null, placeNames: null, status: 'idle', updatedAt: null }));

// Keep `place` in the chosen language.
useLangStore.subscribe((st) => {
  const names = useLocationStore.getState().placeNames;
  if (names) useLocationStore.setState({ place: names[st.lang] });
});

let inflight: Promise<void> | null = null;

/** Fallback name from the phone's own geocoder (Apple's often stops at "Dhaka" in Bangladesh). */
function devicePlaceName(g: Location.LocationGeocodedAddress) {
  const area = g.district ?? g.subregion ?? g.name ?? g.street;
  const city = g.city ?? g.region;
  return [area, city].filter((v, i, a) => v && a.indexOf(v) === i).join(', ') || null;
}

const MAPTILER_KEY = process.env.EXPO_PUBLIC_MAPTILER_KEY;

type MtFeature = { id?: string; place_type?: string[]; text?: string; text_bn?: string; text_en?: string; context?: MtFeature[] };

const stripDistrict = (v: string | undefined) => v?.replace(/\s*(জেলা|District)$/i, '').trim() || undefined;

/**
 * Locality + district from MapTiler (OpenStreetMap), which knows Bangladesh's
 * areas, upazilas and districts: "সিদ্ধিরগঞ্জ, নারায়ণগঞ্জ" / "Shiddhirganj, Narayanganj".
 */
async function mapTilerPlace({ lat, lng }: Coords): Promise<Record<Lang, string> | null> {
  if (!MAPTILER_KEY) return null;
  const res = await fetch(`https://api.maptiler.com/geocoding/${lng},${lat}.json?key=${MAPTILER_KEY}&language=bn,en&limit=1`);
  if (!res.ok) return null;
  const f = ((await res.json()) as { features?: MtFeature[] }).features?.[0];
  if (!f) return null;
  const all = [f, ...(f.context ?? [])];
  const kind = (x: MtFeature) => x.place_type?.[0] ?? x.id?.split('.')[0] ?? '';
  const find = (...kinds: string[]) => kinds.map((k) => all.find((x) => kind(x) === k)).find(Boolean);
  const name = (lang: Lang) => {
    const pick = (x: MtFeature | undefined) => (x ? (lang === 'bn' ? x.text_bn : x.text_en) ?? x.text : undefined);
    const district = stripDistrict(pick(find('county'))) ?? pick(find('region'));
    let area = pick(find('neighbourhood', 'locality', 'place'));
    // Inside a district town the "place" is the town itself; a named spot nearby is more useful.
    if ((!area || area === district) && ['address', 'poi'].includes(kind(f))) area = pick(f);
    if (!area || area === district) area = pick(find('municipality', 'joint_municipality'))?.replace(/\s*(সদর উপজেলা|Sadar Upazila|উপজেলা|Upazila)$/i, '').trim();
    return [area, district].filter((v, i, a) => v && a.indexOf(v) === i).join(', ');
  };
  const bn = name('bn');
  const en = name('en');
  return bn || en ? { bn: bn || en, en: en || bn } : null;
}

/**
 * Read a fresh GPS fix. `force` skips the 2-minute reuse window (used by the
 * pin button and the profile "use my location" button).
 */
export function refreshLocation(force = false): Promise<void> {
  if (inflight) return inflight;
  const s = useLocationStore.getState();
  if (!force && s.status === 'granted' && s.updatedAt && Date.now() - s.updatedAt < 2 * 60_000) return Promise.resolve();
  inflight = (async () => {
    try {
      if (s.status !== 'granted') useLocationStore.setState({ status: 'asking' });
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        useLocationStore.setState({ status: 'denied', place: null, placeNames: null });
        return;
      }
      // A cached fix only if it is very recent; otherwise ask the GPS (it may be from another city).
      const last = force ? null : await Location.getLastKnownPositionAsync({ maxAge: 60_000, requiredAccuracy: 500 });
      const pos = last ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }));
      const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      useLocationStore.setState({ coords, status: 'granted', updatedAt: Date.now() });
      const lang = useLangStore.getState().lang;
      try {
        const names = await mapTilerPlace(coords);
        if (names) {
          useLocationStore.setState({ placeNames: names, place: names[lang] });
          return;
        }
      } catch {
        // Offline or the map service is down: fall back to the phone's geocoder.
      }
      try {
        const [g] = await Location.reverseGeocodeAsync({ latitude: coords.lat, longitude: coords.lng });
        const name = g ? devicePlaceName(g) : null;
        useLocationStore.setState({ place: name, placeNames: name ? { bn: name, en: name } : null });
      } catch {
        // Reverse geocoding is not available everywhere (e.g. web); coordinates still work.
        useLocationStore.setState({ place: null, placeNames: null });
      }
    } catch {
      useLocationStore.setState({ status: 'unavailable' });
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

let watchingAppState = false;

/** Current coords + place name; asks for permission on first use and refreshes when the app returns. */
export function useMyLocation() {
  const s = useLocationStore();
  useEffect(() => {
    if (s.status === 'idle') void refreshLocation();
  }, [s.status]);
  useEffect(() => {
    if (watchingAppState) return;
    watchingAppState = true;
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') void refreshLocation();
    });
    return () => {
      sub.remove();
      watchingAppState = false;
    };
  }, []);
  return s;
}
