/**
 * The traveller's current position. Asks for foreground permission once; if it
 * is refused or unavailable (web, simulator) the app says so and works from
 * Dhaka for distances, without pretending that is where the person is.
 */
import * as Location from 'expo-location';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { create } from 'zustand';

export type Coords = { lat: number; lng: number };

/** Fallback for distances when location is off: central Dhaka. */
export const DHAKA: Coords = { lat: 23.8103, lng: 90.4125 };

type LocState = {
  coords: Coords;
  /** Locality from reverse geocoding, e.g. "Uttara, Dhaka". null = unknown. */
  place: string | null;
  status: 'idle' | 'asking' | 'granted' | 'denied' | 'unavailable';
  updatedAt: number | null;
};

export const useLocationStore = create<LocState>(() => ({ coords: DHAKA, place: null, status: 'idle', updatedAt: null }));

let inflight: Promise<void> | null = null;

/** "Mirpur 10, Mirpur, Dhaka" style name from a geocode result: neighbourhood, then city. */
function placeName(g: Location.LocationGeocodedAddress) {
  const area = g.district ?? g.subregion ?? g.name ?? g.street;
  const city = g.city ?? g.region;
  return [area, city].filter((v, i, a) => v && a.indexOf(v) === i).join(', ') || null;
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
        useLocationStore.setState({ status: 'denied', place: null });
        return;
      }
      // A cached fix only if it is very recent; otherwise ask the GPS (it may be from another city).
      const last = force ? null : await Location.getLastKnownPositionAsync({ maxAge: 60_000, requiredAccuracy: 500 });
      const pos = last ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }));
      const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      useLocationStore.setState({ coords, status: 'granted', updatedAt: Date.now() });
      try {
        const [g] = await Location.reverseGeocodeAsync({ latitude: coords.lat, longitude: coords.lng });
        useLocationStore.setState({ place: g ? placeName(g) : null });
      } catch {
        // Reverse geocoding is not available everywhere (e.g. web); coordinates still work.
        useLocationStore.setState({ place: null });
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
