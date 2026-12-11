/**
 * Onboarding state and travel preferences (S02–S03). Kept on-device so the
 * app works signed out; synced to user_preferences after sign-in.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { SHOW_INTRO_EVERY_LAUNCH } from '@/config';

export const INTERESTS = [
  { key: 'hills', label: 'পাহাড়', icon: 'Mountain' },
  { key: 'sea', label: 'সমুদ্র', icon: 'Waves' },
  { key: 'nature', label: 'বন ও প্রকৃতি', icon: 'Leaf' },
  { key: 'history', label: 'ইতিহাস ও ঐতিহ্য', icon: 'Landmark' },
  { key: 'tea', label: 'চা-বাগান', icon: 'Coffee' },
  { key: 'food', label: 'স্থানীয় খাবার', icon: 'Soup' },
] as const;

export const COMPANIONS = [
  { key: 'solo', label: 'একা' },
  { key: 'friends', label: 'বন্ধুরা' },
  { key: 'family', label: 'পরিবার' },
] as const;

export type Interest = (typeof INTERESTS)[number]['key'];
export type Companions = (typeof COMPANIONS)[number]['key'];

type PrefsState = {
  onboarded: boolean;
  interests: Interest[];
  companions: Companions | null;
  /** Set when local prefs changed and still need pushing to the server. */
  dirty: boolean;
  toggleInterest: (i: Interest) => void;
  setCompanions: (c: Companions) => void;
  finishOnboarding: () => void;
  markSynced: () => void;
  setFromServer: (p: { interests: Interest[]; companions: Companions | null }) => void;
};

export const usePrefs = create<PrefsState>()(
  persist(
    (set, get) => ({
      onboarded: false,
      interests: [],
      companions: null,
      dirty: false,
      toggleInterest: (i) =>
        set({
          interests: get().interests.includes(i) ? get().interests.filter((x) => x !== i) : [...get().interests, i],
          dirty: true,
        }),
      setCompanions: (c) => set({ companions: c, dirty: true }),
      finishOnboarding: () => set({ onboarded: true }),
      markSynced: () => set({ dirty: false }),
      setFromServer: (p) => set({ ...p, dirty: false }),
    }),
    { name: 'terrava-prefs', storage: createJSONStorage(() => AsyncStorage) },
  ),
);

// Testing mode: every JS load (app start or reload) begins with the intro again.
// Interests and companions are kept, so the preferences step is pre-filled.
if (SHOW_INTRO_EVERY_LAUNCH) {
  const replay = () => usePrefs.setState({ onboarded: false });
  if (usePrefs.persist.hasHydrated()) replay();
  else {
    const off = usePrefs.persist.onFinishHydration(() => {
      replay();
      off();
    });
  }
}
