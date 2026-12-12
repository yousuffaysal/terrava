import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/** Alert stories the traveller has already been shown in the launch pop-up. */
export const useNewsSeen = create<{ seen: string[]; markSeen: (ids: string[]) => void; deckHinted: boolean; setDeckHinted: () => void }>()(
  persist(
    (set, get) => ({
      seen: [],
      markSeen: (ids) => set({ seen: [...new Set([...ids, ...get().seen])].slice(0, 300) }),
      // The news deck shows how to swipe once, then never again.
      deckHinted: false,
      setDeckHinted: () => set({ deckHinted: true }),
    }),
    { name: 'terrava-news-seen', storage: createJSONStorage(() => AsyncStorage) },
  ),
);

/** True once the launch film has finished (pop-ups wait for it). */
export const useIntroDone = create<{ done: boolean; setDone: () => void }>((set) => ({ done: false, setDone: () => set({ done: true }) }));
