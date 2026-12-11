import {
  AnekBangla_400Regular,
  AnekBangla_500Medium,
  AnekBangla_600SemiBold,
  AnekBangla_700Bold,
  AnekBangla_800ExtraBold,
} from '@expo-google-fonts/anek-bangla';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
} from '@expo-google-fonts/inter';
import { Sora_600SemiBold, Sora_700Bold, Sora_800ExtraBold } from '@expo-google-fonts/sora';

import melons from '@/theme/brandFont';

export const fontAssets = {
  AnekBangla_400Regular,
  AnekBangla_500Medium,
  AnekBangla_600SemiBold,
  AnekBangla_700Bold,
  AnekBangla_800ExtraBold,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
  Sora_600SemiBold,
  Sora_700Bold,
  Sora_800ExtraBold,
  ...(melons ? { Melons: melons } : {}),
};

export type Weight = 400 | 500 | 600 | 700 | 800;

const suffix: Record<Weight, string> = {
  400: '400Regular',
  500: '500Medium',
  600: '600SemiBold',
  700: '700Bold',
  800: '800ExtraBold',
};

/** Body/UI font: Anek Bangla in Bangla mode, Inter in English mode. */
export function uiFont(lang: 'bn' | 'en', weight: Weight): string {
  return `${lang === 'bn' ? 'AnekBangla' : 'Inter'}_${suffix[weight]}`;
}

/** Labels, numbers, kickers. Sora ships 600–800 only. */
export function labelFont(weight: Weight): string {
  const w = weight < 600 ? 600 : weight;
  return `Sora_${suffix[w]}`;
}

/**
 * Melons (logo/display) is a licensed font (© Abo Daniel Studio, all rights
 * reserved), so it is not in the public repo. Until it's licensed and loaded,
 * display text falls back to Sora ExtraBold.
 */
export const displayFont = 'Sora_800ExtraBold';

/** The real Melons face where the licensed file is present (share card titles), else Sora ExtraBold. */
export const brandFont = melons ? 'Melons' : 'Sora_800ExtraBold';
