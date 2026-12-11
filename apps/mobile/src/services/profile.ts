/**
 * The signed-in traveller's profile: public row in `profiles` (name, photo,
 * handle, bio, home, travel style, dream place, card theme) and private
 * details in `profile_private` (phone, blood group, birth date, medical note),
 * which only the owner can read.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { manipulateAsync, SaveFormat, type Action } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import type { AvatarRef } from '@/components/ui';
import { Sentry } from '@/lib/sentry';
import { supabase } from '@/lib/supabase';

import { useSession } from './auth';

export const TRAVEL_STYLES = [
  { key: 'backpacker', label: 'ব্যাকপ্যাকার' },
  { key: 'explorer', label: 'অভিযাত্রী' },
  { key: 'comfort', label: 'আরামপ্রিয়' },
  { key: 'family', label: 'পরিবার নিয়ে' },
  { key: 'photographer', label: 'ফটোগ্রাফার' },
  { key: 'foodie', label: 'খাদ্যরসিক' },
] as const;
export type TravelStyle = (typeof TRAVEL_STYLES)[number]['key'];

/** Profile card colour themes: [band, text on band, accent]. */
export const THEMES = {
  lime: { band: '#CDE84A', on: '#141518', accent: '#096759' },
  teal: { band: '#096759', on: '#D9DF3E', accent: '#CDE84A' },
  sunset: { band: '#F2A25C', on: '#141518', accent: '#B5432F' },
  ocean: { band: '#8CCBEB', on: '#0E3550', accent: '#1F5F8B' },
  ink: { band: '#141518', on: '#CDE84A', accent: '#CDE84A' },
} as const;
export type ThemeKey = keyof typeof THEMES;

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;

export type Profile = {
  id: string;
  displayName: string;
  avatar: AvatarRef;
  username: string | null;
  bio: string | null;
  homeArea: string | null;
  travelStyle: TravelStyle | null;
  dreamDestination: string | null;
  theme: ThemeKey;
  createdAt: string;
  /** True while the name is still the e-mail prefix the sign-up gave it. */
  nameFromEmail: boolean;
};

export type PrivateDetails = {
  phone: string | null;
  bloodGroup: string | null;
  birthDate: string | null;
  medicalNote: string | null;
};

export function useProfile() {
  const session = useSession();
  const uid = session?.user.id;
  const email = session?.user.email ?? '';
  return useQuery({
    queryKey: ['profile', uid],
    enabled: !!uid,
    staleTime: 10 * 60_000,
    queryFn: async (): Promise<Profile | null> => {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, display_name, avatar_path, username, bio, home_area, travel_style, dream_destination, theme, created_at')
        .eq('id', uid!)
        .maybeSingle();
      if (error || !data) return null;
      return {
        id: data.id,
        displayName: data.display_name,
        avatar: data.avatar_path || 'av-1',
        username: data.username,
        bio: data.bio,
        homeArea: data.home_area,
        travelStyle: data.travel_style,
        dreamDestination: data.dream_destination,
        theme: (data.theme in THEMES ? data.theme : 'lime') as ThemeKey,
        createdAt: data.created_at,
        nameFromEmail: !!email && data.display_name === email.split('@')[0],
      };
    },
  });
}

export function usePrivateDetails() {
  const session = useSession();
  const uid = session?.user.id;
  return useQuery({
    queryKey: ['profile-private', uid],
    enabled: !!uid,
    queryFn: async (): Promise<PrivateDetails> => {
      const { data } = await supabase.from('profile_private').select('phone, blood_group, birth_date, medical_note').eq('user_id', uid!).maybeSingle();
      return { phone: data?.phone ?? null, bloodGroup: data?.blood_group ?? null, birthDate: data?.birth_date ?? null, medicalNote: data?.medical_note ?? null };
    },
  });
}

export type ProfileUpdate = {
  displayName: string;
  username: string | null;
  bio: string | null;
  homeArea: string | null;
  travelStyle: TravelStyle | null;
  dreamDestination: string | null;
  theme: ThemeKey;
  avatar: AvatarRef;
  /** A newly picked local photo to upload (replaces `avatar`). */
  photo?: { uri: string; mime: string; base64?: string | null } | null;
  priv: PrivateDetails;
};

const clean = (v: string | null | undefined, max: number) => {
  const s = (v ?? '').trim().slice(0, max);
  return s ? s : null;
};

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
/** base64 → bytes, without relying on atob or FileReader (both patchy in React Native). */
export function base64ToBytes(b64: string) {
  const clean = b64.replace(/^data:[^,]*,/, '').replace(/[^A-Za-z0-9+/]/g, '');
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let o = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const a = B64.indexOf(clean[i]);
    const b = B64.indexOf(clean[i + 1]);
    const c = i + 2 < clean.length ? B64.indexOf(clean[i + 2]) : -1;
    const d = i + 3 < clean.length ? B64.indexOf(clean[i + 3]) : -1;
    out[o++] = (a << 2) | (b >> 4);
    if (c >= 0) out[o++] = ((b & 15) << 4) | (c >> 2);
    if (d >= 0) out[o++] = ((c & 3) << 6) | d;
  }
  return out.subarray(0, o);
}

/** Upload a picked photo to avatars/<uid>/… and return its storage path. */
async function uploadAvatar(uid: string, uri: string, mime: string, base64?: string | null) {
  const ext = mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : 'jpg';
  const path = `${uid}/${Date.now()}.${ext}`;
  // The picker hands back base64; reading file:// URIs through fetch() is unreliable on device.
  const body = base64 ? base64ToBytes(base64) : await (await fetch(uri)).arrayBuffer();
  const { error } = await supabase.storage.from('avatars').upload(path, body, { contentType: mime, upsert: true });
  if (error) throw error;
  return path;
}

export class ProfileError extends Error {
  constructor(public code: 'username-taken' | 'username-format' | 'name' | 'upload' | 'save') {
    super(code);
  }
}

export function useSaveProfile() {
  const session = useSession();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (u: ProfileUpdate) => {
      const uid = session?.user.id;
      if (!uid) throw new ProfileError('save');
      const name = clean(u.displayName, 60);
      if (!name) throw new ProfileError('name');
      const username = clean(u.username?.replace(/^@/, '').toLowerCase(), 30);
      if (username && !/^[a-z0-9_]{3,30}$/.test(username)) throw new ProfileError('username-format');

      let avatar = u.avatar;
      const old = (qc.getQueryData(['profile', uid]) as Profile | null | undefined)?.avatar;
      if (u.photo) {
        try {
          avatar = await uploadAvatar(uid, u.photo.uri, u.photo.mime, u.photo.base64);
        } catch {
          throw new ProfileError('upload');
        }
      }
      const { error } = await supabase
        .from('profiles')
        .update({
          display_name: name,
          username,
          bio: clean(u.bio, 300),
          home_area: clean(u.homeArea, 80),
          travel_style: u.travelStyle,
          dream_destination: clean(u.dreamDestination, 80),
          theme: u.theme,
          avatar_path: avatar,
        })
        .eq('id', uid);
      if (error) throw new ProfileError(error.code === '23505' ? 'username-taken' : 'save');

      const p = u.priv;
      const { error: e2 } = await supabase.from('profile_private').upsert({
        user_id: uid,
        phone: clean(p.phone, 20),
        blood_group: p.bloodGroup || null,
        birth_date: p.birthDate || null,
        medical_note: clean(p.medicalNote, 300),
      });
      if (e2) throw new ProfileError('save');

      // Drop the replaced photo so storage does not fill up with old ones.
      if (old && old !== avatar && old.startsWith(`${uid}/`)) void supabase.storage.from('avatars').remove([old]);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['profile'] });
      void qc.invalidateQueries({ queryKey: ['profile-private'] });
      void qc.invalidateQueries({ queryKey: ['group'] });
      void qc.invalidateQueries({ queryKey: ['community'] });
    },
  });
}

/** First word of the display name ("Ayesha Rahman" → "Ayesha"). */
export const firstName = (name: string | undefined) => name?.trim().split(/\s+/)[0] ?? '';

export type PickedPhoto = { uri: string; mime: string; base64: string | null };

/**
 * Opens the gallery or camera with a square crop. Resolves to null when the
 * traveller cancels; throws ProfileError('upload') for a refused camera or an unreadable photo.
 */
export async function pickPhoto(camera: boolean): Promise<PickedPhoto | null> {
  // No system crop screen (allowsEditing): in Expo Go on recent iOS it closes right after
  // the pick and reports "cancelled". We square-crop ourselves below instead.
  // No base64 from the picker either: a full-size photo as base64 can run the app out of memory.
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.9, allowsEditing: false, exif: false };
  Sentry.addBreadcrumb({ category: 'photo', message: `open ${camera ? 'camera' : 'library'}` });
  if (camera) {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new ProfileError('upload');
  }
  let res: ImagePicker.ImagePickerResult;
  try {
    res = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  } catch (e) {
    Sentry.captureException(e, { tags: { flow: 'photo', step: 'picker' } });
    throw new ProfileError('upload');
  }
  const a = res.canceled ? null : res.assets?.[0];
  Sentry.addBreadcrumb({ category: 'photo', message: a ? `picked ${a.width}x${a.height} ${a.mimeType ?? ''}` : 'cancelled' });
  if (!a) return null;
  // Centre square, 720px JPEG (about 80 KB), done natively before anything reaches JavaScript.
  try {
    const side = Math.min(a.width, a.height);
    const actions: Action[] =
      side > 0
        ? [{ crop: { originX: Math.floor((a.width - side) / 2), originY: Math.floor((a.height - side) / 2), width: side, height: side } }, { resize: { width: Math.min(side, 720) } }]
        : [{ resize: { width: 720 } }];
    const small = await manipulateAsync(a.uri, actions, { compress: 0.78, format: SaveFormat.JPEG, base64: true });
    if (!small.base64) throw new Error('no base64');
    return { uri: small.uri, mime: 'image/jpeg', base64: small.base64 };
  } catch (e) {
    Sentry.captureException(e, { tags: { flow: 'photo', step: 'resize' } });
    throw new ProfileError('upload');
  }
}

/** Uploads a picked photo and makes it the profile picture straight away. */
export function useSetPhoto() {
  const session = useSession();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (photo: PickedPhoto) => {
      const uid = session?.user.id;
      if (!uid) throw new ProfileError('save');
      const old = (qc.getQueryData(['profile', uid]) as Profile | null | undefined)?.avatar;
      let path: string;
      try {
        path = await uploadAvatar(uid, photo.uri, photo.mime, photo.base64);
      } catch (e) {
        Sentry.captureException(e, { tags: { flow: 'photo', step: 'upload' } });
        throw new ProfileError('upload');
      }
      const { error } = await supabase.from('profiles').update({ avatar_path: path }).eq('id', uid);
      if (error) {
        Sentry.captureException(error, { tags: { flow: 'photo', step: 'save' } });
        throw new ProfileError('save');
      }
      if (old && old !== path && old.startsWith(`${uid}/`)) void supabase.storage.from('avatars').remove([old]);
      // Show it at once, then refetch.
      qc.setQueryData(['profile', uid], (p: Profile | null | undefined) => (p ? { ...p, avatar: path } : p));
      return path;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['profile'] });
      void qc.invalidateQueries({ queryKey: ['group'] });
    },
  });
}
