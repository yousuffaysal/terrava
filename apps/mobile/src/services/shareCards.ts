/**
 * Trip share cards (S21): what goes on a card, the road route for its map,
 * and saving cards to Supabase (`share_cards` + the public `cards` bucket) so
 * they can be reopened from the profile and shared again.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { Sentry } from '@/lib/sentry';
import { supabase } from '@/lib/supabase';

import { useSession } from './auth';
import { base64ToBytes, type PickedPhoto } from './profile';

export type CardTheme = 'green' | 'night' | 'paper';
export type BadgeKind = 'mountain' | 'sea' | 'forest' | 'tea' | 'history' | 'river' | 'explorer';
export type CardPoint = { name: string; lat: number; lng: number };

/** Everything the card shows. Text on the card is English, like the design; captions may be Bangla. */
export type CardData = {
  destinationSlug: string | null;
  title: string;
  subtitle: string;
  placeLine: string;
  caption: string;
  dayNo: number;
  /** Local file, remote URL or a bundled require(). */
  photo: string | number | null;
  from: CardPoint;
  to: CardPoint;
  startDate: string; // YYYY-MM-DD
  days: number;
  places: number;
  friends: number;
  theme: CardTheme;
  badge: BadgeKind;
};

export type SavedCard = CardData & { id: string; photoPath: string | null; imagePath: string | null; distanceKm: number | null; driveMin: number | null; createdAt: string };

export const SUBTITLES = ['ADVENTURE', 'ESCAPE', 'GETAWAY', 'JOURNEY', 'DIARIES', 'WEEKEND'] as const;

export const BADGES: Record<BadgeKind, string> = {
  mountain: 'Mountain Explorer',
  sea: 'Sea Lover',
  forest: 'Forest Wanderer',
  tea: 'Tea Trail Walker',
  history: 'History Hunter',
  river: 'River Rover',
  explorer: 'Bangladesh Explorer',
};

/** A badge that suits the place, from its categories. */
export function badgeFor(categories: string[] | undefined): BadgeKind {
  const c = new Set(categories ?? []);
  if (c.has('hills') || c.has('mountain')) return 'mountain';
  if (c.has('sea') || c.has('islands') || c.has('beach')) return 'sea';
  if (c.has('tea')) return 'tea';
  if (c.has('history') || c.has('heritage')) return 'history';
  if (c.has('haor') || c.has('river') || c.has('lake') || c.has('waterfall') || c.has('wetland')) return 'river';
  if (c.has('forest') || c.has('nature')) return 'forest';
  return 'explorer';
}

const KNOWN_CODES: Record<string, string> = {
  dhaka: 'DAC',
  "cox's bazar": 'CXB',
  'coxs bazar': 'CXB',
  'cox’s bazar': 'CXB',
  sylhet: 'ZYL',
  chattogram: 'CGP',
  chittagong: 'CGP',
  jashore: 'JSR',
  jessore: 'JSR',
  rajshahi: 'RJH',
  saidpur: 'SPD',
  barishal: 'BZL',
  barisal: 'BZL',
};

/** Three-letter, airport-style code: real codes for airport cities, else first letter + consonants (Sajek → SJK). */
export function placeCode(name: string): string {
  const key = name.trim().toLowerCase();
  if (KNOWN_CODES[key]) return KNOWN_CODES[key];
  const letters = key.replace(/[^a-z]/g, '').toUpperCase();
  if (!letters) return 'BGD';
  let code = letters[0];
  for (const ch of letters.slice(1)) {
    if (code.length === 3) break;
    if (!'AEIOU'.includes(ch) && ch !== code[code.length - 1]) code += ch;
  }
  for (const ch of letters.slice(1)) if (code.length < 3) code += ch;
  return code.padEnd(3, 'X');
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function addDays(iso: string, n: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** "12–15 Dec" / "28 Dec – 2 Jan", plus the year of the last day. */
export function tripDates(startIso: string, days: number) {
  const a = new Date(`${startIso}T00:00:00Z`);
  const b = new Date(`${addDays(startIso, Math.max(days, 1) - 1)}T00:00:00Z`);
  const ma = MONTHS[a.getUTCMonth()];
  const mb = MONTHS[b.getUTCMonth()];
  const range =
    days <= 1 ? `${a.getUTCDate()} ${ma}` : ma === mb ? `${a.getUTCDate()}–${b.getUTCDate()} ${ma}` : `${a.getUTCDate()} ${ma} – ${b.getUTCDate()} ${mb}`;
  return { range, year: b.getUTCFullYear() };
}

/** Straight-line km × a typical road factor, for when the route service is unreachable. */
export function roughRoadKm(a: CardPoint, b: CardPoint) {
  const rad = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return Math.round(6371 * 2 * Math.asin(Math.sqrt(h)) * 1.3);
}

export type TripRoute = { km: number; min: number | null; path: [number, number][] };

/**
 * openrouteservice times assume free-flowing roads at speed limits, about half
 * of what a Dhaka → Cox's Bazar (≈ 9–10 h) or Dhaka → Sajek trip really takes.
 * This factor brings them to realistic door-to-door times on Bangladesh roads.
 */
const BD_TRAFFIC = 2;
const quarter = (min: number) => Math.max(15, Math.round(min / 15) * 15);

/** Realistic driving time from the route service's free-flow minutes. */
export const realDriveMin = (orsMin: number) => quarter(orsMin * BD_TRAFFIC);

/** Driving time from distance alone (~40 km/h door to door), until the real route arrives. */
export const roughDriveMin = (km: number) => quarter((km / 40) * 60);

/** "~9h 30m" / "~45m" (always approximate). */
export function driveText(min: number) {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return `~${h ? (m ? `${h}h ${m}m` : `${h}h`) : `${m}m`}`;
}

/** Road route from the trip-route function (openrouteservice); null while loading or if unavailable. */
export function useTripRoute(from: CardPoint, to: CardPoint) {
  const session = useSession();
  const key = [from.lat, from.lng, to.lat, to.lng].map((v) => v.toFixed(3));
  return useQuery({
    queryKey: ['trip-route', ...key],
    enabled: !!session,
    staleTime: Infinity,
    gcTime: 60 * 60_000,
    retry: 1,
    queryFn: async (): Promise<TripRoute | null> => {
      const { data, error } = await supabase.functions.invoke('trip-route', { body: { from: { lat: from.lat, lng: from.lng }, to: { lat: to.lat, lng: to.lng } } });
      if (error || !data?.path) return null;
      return data as TripRoute;
    },
  });
}

type Row = {
  id: string;
  destination_slug: string | null;
  title: string;
  subtitle: string;
  place_line: string;
  caption: string;
  day_no: number;
  photo_path: string | null;
  from_name: string;
  from_lat: number;
  from_lng: number;
  to_name: string;
  to_lat: number;
  to_lng: number;
  distance_km: number | null;
  drive_min: number | null;
  start_date: string;
  days: number;
  places: number;
  friends: number;
  theme: CardTheme;
  image_path: string | null;
  created_at: string;
};

export const cardFileUrl = (path: string) => supabase.storage.from('cards').getPublicUrl(path).data.publicUrl;

function fromRow(r: Row, badge: BadgeKind): SavedCard {
  return {
    id: r.id,
    destinationSlug: r.destination_slug,
    title: r.title,
    subtitle: r.subtitle,
    placeLine: r.place_line,
    caption: r.caption,
    dayNo: r.day_no,
    photo: r.photo_path ? cardFileUrl(r.photo_path) : null,
    photoPath: r.photo_path,
    from: { name: r.from_name, lat: r.from_lat, lng: r.from_lng },
    to: { name: r.to_name, lat: r.to_lat, lng: r.to_lng },
    distanceKm: r.distance_km,
    driveMin: r.drive_min,
    startDate: r.start_date,
    days: r.days,
    places: r.places,
    friends: r.friends,
    theme: r.theme,
    badge,
    imagePath: r.image_path,
    createdAt: r.created_at,
  };
}

const COLS =
  'id, destination_slug, title, subtitle, place_line, caption, day_no, photo_path, from_name, from_lat, from_lng, to_name, to_lat, to_lng, distance_km, drive_min, start_date, days, places, friends, theme, image_path, created_at';

/** The signed-in traveller's saved cards, newest first. The badge is re-derived by the caller from the place. */
export function useMyCards() {
  const session = useSession();
  const uid = session?.user.id;
  return useQuery({
    queryKey: ['share-cards', uid],
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase.from('share_cards').select(COLS).order('created_at', { ascending: false }).limit(50);
      if (error) throw error;
      return (data as Row[]).map((r) => fromRow(r, 'explorer'));
    },
  });
}

export function useCard(id: string | undefined) {
  const session = useSession();
  return useQuery({
    queryKey: ['share-card', id],
    enabled: !!id && !!session,
    queryFn: async () => {
      const { data, error } = await supabase.from('share_cards').select(COLS).eq('id', id!).maybeSingle();
      if (error) throw error;
      return data ? fromRow(data as Row, 'explorer') : null;
    },
  });
}

export class CardError extends Error {
  constructor(public code: 'sign-in' | 'upload' | 'save') {
    super(code);
  }
}

/**
 * Saves the card: the row first (to get an id), then the traveller's own photo
 * if they picked one, then the finished card image (base64 JPEG from the capture).
 */
export function useSaveCard() {
  const session = useSession();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data, km, driveMin, newPhoto, imageBase64 }: { id?: string; data: CardData; km: number | null; driveMin: number | null; newPhoto: PickedPhoto | null; imageBase64: string }) => {
      const uid = session?.user.id;
      if (!uid) throw new CardError('sign-in');
      const fields = {
        destination_slug: data.destinationSlug,
        title: data.title.slice(0, 40),
        subtitle: data.subtitle.slice(0, 20),
        place_line: data.placeLine.slice(0, 60),
        caption: data.caption.slice(0, 60),
        day_no: data.dayNo,
        from_name: data.from.name.slice(0, 40),
        from_lat: data.from.lat,
        from_lng: data.from.lng,
        to_name: data.to.name.slice(0, 40),
        to_lat: data.to.lat,
        to_lng: data.to.lng,
        distance_km: km,
        drive_min: driveMin,
        start_date: data.startDate,
        days: data.days,
        places: data.places,
        friends: data.friends,
        theme: data.theme,
        updated_at: new Date().toISOString(),
      };
      let cardId = id;
      if (cardId) {
        const { error } = await supabase.from('share_cards').update(fields).eq('id', cardId);
        if (error) throw new CardError('save');
      } else {
        const { data: row, error } = await supabase.from('share_cards').insert(fields).select('id').single();
        if (error || !row) {
          Sentry.captureException(error, { tags: { flow: 'share-card', step: 'insert' } });
          throw new CardError('save');
        }
        cardId = row.id as string;
      }
      const patch: { photo_path?: string; image_path?: string } = {};
      try {
        if (newPhoto?.base64) {
          const path = `${uid}/${cardId}-photo-${Date.now()}.jpg`;
          const up = await supabase.storage.from('cards').upload(path, base64ToBytes(newPhoto.base64), { contentType: 'image/jpeg', upsert: true });
          if (up.error) throw up.error;
          patch.photo_path = path;
        }
        const imagePath = `${uid}/${cardId}-${Date.now()}.jpg`;
        const up = await supabase.storage.from('cards').upload(imagePath, base64ToBytes(imageBase64), { contentType: 'image/jpeg', upsert: true });
        if (up.error) throw up.error;
        patch.image_path = imagePath;
      } catch (e) {
        Sentry.captureException(e, { tags: { flow: 'share-card', step: 'upload' } });
        throw new CardError('upload');
      }
      // Replace older files of this card.
      const { data: old } = await supabase.from('share_cards').select('photo_path, image_path').eq('id', cardId).single();
      const { error } = await supabase.from('share_cards').update(patch).eq('id', cardId);
      if (error) throw new CardError('save');
      const stale = [old?.image_path, patch.photo_path ? old?.photo_path : null].filter((p): p is string => !!p && p.startsWith(`${uid}/`));
      if (stale.length) void supabase.storage.from('cards').remove(stale);
      return cardId;
    },
    onSuccess: (cardId) => {
      void qc.invalidateQueries({ queryKey: ['share-cards'] });
      void qc.invalidateQueries({ queryKey: ['share-card', cardId] });
    },
  });
}

export function useDeleteCard() {
  const qc = useQueryClient();
  const session = useSession();
  return useMutation({
    mutationFn: async (card: SavedCard) => {
      const { error } = await supabase.from('share_cards').delete().eq('id', card.id);
      if (error) throw new CardError('save');
      const uid = session?.user.id;
      const files = [card.imagePath, card.photoPath].filter((p): p is string => !!p && !!uid && p.startsWith(`${uid}/`));
      if (files.length) void supabase.storage.from('cards').remove(files);
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['share-cards'] }),
  });
}
