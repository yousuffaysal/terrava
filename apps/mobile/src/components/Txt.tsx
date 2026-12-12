import { createContext, useContext, type ReactNode } from 'react';
import { StyleSheet, Text, type TextProps, type TextStyle } from 'react-native';

import { useLangStore } from '@/i18n';
import { colors } from '@/theme/tokens';
import { brandFont, labelFont, uiFont, type Weight } from '@/theme/fonts';

type Props = TextProps & {
  /** ui = Anek Bangla / Inter, label = Sora, display = Melons */
  font?: 'ui' | 'label' | 'display';
  weight?: Weight;
  size?: number;
  color?: string;
  align?: TextStyle['textAlign'];
  upper?: boolean;
};

const BANGLA = /[ঀ-৿]/;
const Nested = createContext(false);

const plain = (n: ReactNode): string =>
  typeof n === 'string' || typeof n === 'number' ? String(n) : Array.isArray(n) ? n.map(plain).join('') : '';

/**
 * Text with the design's fonts. Anek Bangla's marks reach ~1.13em above the
 * baseline (reph, i-kar) and ~0.56em below (u-kar), more than any sensible line
 * height, and iOS/Android clip ink outside the view. So every top-level Txt gets
 * invisible headroom: extra vertical padding cancelled by an equal negative
 * margin. Layout and line spacing stay exactly as designed; glyphs never clip.
 */
export function Txt({
  font = 'ui',
  weight = 400,
  size = 15,
  color = colors.text,
  align,
  upper,
  style,
  children,
  ...rest
}: Props) {
  const lang = useLangStore((s) => s.lang);
  const nested = useContext(Nested);
  // Bangla text uses the Bangla font even in English mode (place names, chat).
  const text = plain(children);
  const latinOnly = text.trim() !== '' && !BANGLA.test(text);
  const heading = latinOnly && (font === 'display' || (font === 'ui' && size >= 22 && weight >= 700));
  const bangla = !heading && (font === 'ui' || font === 'display') && (lang === 'bn' || !latinOnly);
  // Headings speak in the logo's typeface (Melons). It has Latin letters only, so Bangla headings
  // keep Anek Bangla; a big, heavy Latin line (an English-mode title) becomes a brand heading.
  const fontFamily = heading ? brandFont : font === 'label' ? labelFont(weight) : uiFont(bangla ? 'bn' : 'en', font === 'display' ? 800 : weight);
  const lineHeight = Math.round(size * (bangla ? 1.4 : 1.25));
  const base: TextStyle = {
    fontFamily,
    fontSize: size,
    lineHeight,
    color,
    textAlign: align,
    textTransform: upper ? 'uppercase' : undefined,
    letterSpacing: font === 'label' && upper ? 0.8 : undefined,
  };

  let headroom: TextStyle | null = null;
  if (!nested) {
    const f = (StyleSheet.flatten(style) ?? {}) as TextStyle;
    // Ink past the line box, from the font metrics: Anek Bangla ≈ 0.88 − r/2, Inter ≈ 0.74 − r/2
    // (r = lineHeight / size), so tight custom line heights get more room.
    const r = (typeof f.lineHeight === 'number' ? f.lineHeight : lineHeight) / size;
    const pad = Math.ceil(size * Math.max(bangla ? 0.3 : 0.14, (bangla ? 0.9 : 0.76) - r / 2));
    const num = (...v: unknown[]) => (v.find((x) => typeof x === 'number') as number | undefined) ?? 0;
    headroom = {
      paddingTop: num(f.paddingTop, f.paddingVertical, f.padding) + pad,
      paddingBottom: num(f.paddingBottom, f.paddingVertical, f.padding) + pad,
      marginTop: num(f.marginTop, f.marginVertical, f.margin) - pad,
      marginBottom: num(f.marginBottom, f.marginVertical, f.margin) - pad,
    };
  }

  return (
    <Text {...rest} style={[base, style, headroom]}>
      {nested ? children : <Nested.Provider value>{children}</Nested.Provider>}
    </Text>
  );
}
