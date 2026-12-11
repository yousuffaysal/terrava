/**
 * The traveller's current position. Asks for foreground permission once; if it
 * is refused or unavailable (web, simulator) the app keeps working from Dhaka.
 */
import * as Location from 'expo-location';
import { useEffect } from 'react';
import { create } from 'zustand';

export type Coords = { lat: number; lng: number };

/** Fallback when location is off: central Dhaka. */
export const DHAKA: Coords = { lat: 23.8103, lng: 90.4125 };

type LocState = {
  coords: Coords;
  /** Locality from reverse geocoding, e.g. "Mirpur, Dhaka". null = unknown. */
  place: string | null;
  status: 'idle' | 'asking' | 'granted' | 'denied' | 'unavailable';
  updatedAt: number | null;
};

export const useLocationStore = create<LocState>(() => ({ coords: DHAKA, place: null, status: 'idle', updatedAt: null }));

let inflight: Promise<void> | null = null;

export function refreshLocation(): Promise<void> {
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      useLocationStore.setState({ status: 'asking' });
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        useLocationStore.setState({ status: 'denied' });
        return;
      }
      const last = await Location.getLastKnownPositionAsync({ maxAge: 10 * 60_000 });
      const pos = last ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
      const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      useLocationStore.setState({ coords, status: 'granted', updatedAt: Date.now() });
      try {
        const [g] = await Location.reverseGeocodeAsync({ latitude: coords.lat, longitude: coords.lng });
        if (g) {
          const area = g.district ?? g.subregion ?? g.name;
          const city = g.city ?? g.region;
          const place = [area, city].filter((v, i, a) => v && a.indexOf(v) === i).join(', ');
          useLocationStore.setState({ place: place || null });
        }
      } catch {
        // Reverse geocoding is not available everywhere (e.g. web); coordinates still work.
      }
    } catch {
      useLocationStore.setState({ status: 'unavailable' });
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

/** Current coords + place name; asks for permission on first use. */
export function useMyLocation() {
  const s = useLocationStore();
  useEffect(() => {
    if (s.status === 'idle') void refreshLocation();
  }, [s.status]);
  return s;
}
