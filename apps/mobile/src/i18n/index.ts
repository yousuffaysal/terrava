/**
 * Bilingual strings. Bangla is the source language: UI code passes the Bangla
 * string and `t()` returns the English translation in English mode.
 *
 * `en.json` is the dictionary exported from the design (`i18n-en.js`).
 * `extra.json` holds strings added in code that the design dictionary lacks.
 * Run `npm run i18n:check` to list any t('…') string missing from both.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import designEn from './en.json';
import extraEn from './extra.json';

export type Lang = 'bn' | 'en';

const EN: Record<string, string> = { ...(designEn as Record<string, string>), ...(extraEn as Record<string, string>) };

type LangState = {
  lang: Lang;
  setLang: (lang: Lang) => void;
  toggle: () => void;
};

export const useLangStore = create<LangState>()(
  persist(
    (set, get) => ({
      lang: 'bn',
      setLang: (lang) => set({ lang }),
      toggle: () => set({ lang: get().lang === 'bn' ? 'en' : 'bn' }),
    }),
    // Same key the design prototype used.
    { name: 'terrava-lang', storage: createJSONStorage(() => AsyncStorage) },
  ),
);

const BN_DIGITS = '০১২৩৪৫৬৭৮৯';

export function toLatinDigits(s: string): string {
  return s.replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)));
}

export function toBanglaDigits(s: string): string {
  return s.replace(/[0-9]/g, (d) => BN_DIGITS[Number(d)]);
}

export function translate(bn: string, lang: Lang): string {
  if (lang === 'bn') return bn;
  const hit = EN[bn];
  if (hit) return hit;
  if (__DEV__) console.warn(`[i18n] missing English for: ${bn}`);
  return toLatinDigits(bn);
}

/** Format a number in the current language's digits. */
export function formatNumber(n: number, lang: Lang): string {
  const s = n.toLocaleString('en-IN');
  return lang === 'bn' ? toBanglaDigits(s) : s;
}

export function useT() {
  const lang = useLangStore((s) => s.lang);
  const t = (bn: string) => translate(bn, lang);
  const n = (value: number) => formatNumber(value, lang);
  return { t, n, lang };
}
