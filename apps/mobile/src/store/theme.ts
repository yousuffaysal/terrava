/**
 * Light / dark appearance, kept on the device. The palette itself lives in theme/tokens; switching
 * goes through switchScheme() so the change plays the ThemeCurtain transition.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { captureScreen } from 'react-native-view-shot';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { Scheme } from '@/theme/tokens';

type ThemeState = { scheme: Scheme; setScheme: (s: Scheme) => void };

export const useTheme = create<ThemeState>()(
  persist((set) => ({ scheme: 'light', setScheme: (scheme) => set({ scheme }) }), {
    name: 'terrava-theme',
    storage: createJSONStorage(() => AsyncStorage),
  }),
);

/** A switch in flight: a snapshot of the screen as it was, and where we are heading. */
export type ThemeTransition = { id: number; to: Scheme; uri?: string };
export const useThemeTransition = create<{ t: ThemeTransition | null }>(() => ({ t: null }));

let busy = false;
export async function switchScheme() {
  if (busy) return;
  busy = true;
  const to: Scheme = useTheme.getState().scheme === 'dark' ? 'light' : 'dark';
  let uri: string | undefined;
  if (Platform.OS !== 'web') {
    try {
      uri = await captureScreen({ format: 'jpg', quality: 0.9, result: 'tmpfile' });
    } catch {
      uri = undefined;
    }
  }
  // Cover the screen with the old look first, then rebuild the app underneath it.
  useThemeTransition.setState({ t: { id: Date.now(), to, uri } });
  requestAnimationFrame(() => useTheme.getState().setScheme(to));
}

export function endThemeTransition() {
  busy = false;
  useThemeTransition.setState({ t: null });
}
