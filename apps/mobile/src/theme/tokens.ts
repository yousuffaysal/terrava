/**
 * TERRAVA design tokens, taken from `TERRAVA Handoff.md` §2 and the inline
 * styles in `TERRAVA App v3.dc.html`. Change values here, not in screens.
 */

const light = {
  ink: '#141518',
  white: '#FFFFFF',

  lime: '#CDE84A',
  limeBright: '#D9DF3E',
  limeDark: '#93A92B',
  limeOlive: '#9CA12A',
  limeTint: '#EAF5C3',

  teal: '#096759',
  deepGreen: '#054A40',

  cream: '#ECE7DA',
  paper: '#F5F4EF',

  border: '#E6E4DD',
  borderStrong: '#DEDBD2',

  text2: '#3F4247',
  text3: '#7A7D83',
  text4: '#9A9DA3',
  text5: '#A3A6AC',

  red: '#E5484D',
  redDeep: '#2C1B1E',

  darkBg: '#16171A',
  dark: '#1E2024',
  darkRaised: '#26282C',

  okTint: '#DDF2E3',
  okText: '#1E7A3C',
  infoTint: '#DCEEFA',
  warnTint: '#FDF0D8',
  warn: '#F5A623',
  warnText: '#8A5A00',

  /** Card / sheet surface (white in light mode). */
  surface: '#FFFFFF',
  /** Default text and icon colour on page and card surfaces. */
  text: '#141518',
  /** Strong outline of the chunky 3D controls on page surfaces. */
  outline: '#141518',
  /** Sheet grab handles, quiet dividers. */
  handle: '#D3D0C6',
};

export type Palette = { [K in keyof typeof light]: string };
export type Scheme = 'light' | 'dark';

/**
 * Night palette: not black but the deep greens of the brand, with lime as the light source.
 * ink / white / lime / teal and the alert colours stay the same; surfaces, text greys and tints turn.
 */
const dark: Partial<Palette> = {
  paper: '#081613',
  surface: '#10231E',
  cream: '#0D1E1A',
  text: '#ECF2E6',
  outline: '#3C5C52',
  handle: '#2C4740',
  border: '#1C352E',
  borderStrong: '#24423A',
  text2: '#C3D0C7',
  text3: '#8EA39A',
  text4: '#728980',
  text5: '#647A71',
  limeTint: '#25331A',
  okTint: '#11301F',
  okText: '#7FD69C',
  infoTint: '#10283A',
  warnTint: '#33280F',
  warnText: '#F2C063',
  redDeep: '#3A1C20',
};

/**
 * The live palette. Screens read it at render; switching the scheme rewrites it in place and the
 * app remounts its screens (see ThemeSwitch), so every style picks up the new values.
 */
export const colors: Palette = { ...light };
let scheme: Scheme = 'light';
let version = 0;

export function applyScheme(next: Scheme) {
  if (next === scheme) return;
  scheme = next;
  version++;
  Object.assign(colors, light, next === 'dark' ? dark : {});
}
export const currentScheme = () => scheme;

/** A one-off colour with its night counterpart, for literals outside the palette. */
export const themed = (day: string, night: string) => (scheme === 'dark' ? night : day);

/**
 * A module-level table that uses theme colours (tone maps, lists of tinted items). Reads go to a
 * copy built for the current scheme, so the table follows the theme like inline styles do.
 */
export function live<T extends object>(make: () => T): T {
  let built = make();
  let at = version;
  const cur = () => {
    if (at !== version) {
      built = make();
      at = version;
    }
    return built as Record<PropertyKey, unknown>;
  };
  return new Proxy({} as T, {
    get: (_t, k) => {
      const v = cur()[k];
      return typeof v === 'function' ? (v as (...a: unknown[]) => unknown).bind(cur()) : v;
    },
    has: (_t, k) => k in cur(),
    ownKeys: () => Reflect.ownKeys(cur()).filter((k) => k !== 'length'),
    getOwnPropertyDescriptor: (_t, k) => {
      const d = Reflect.getOwnPropertyDescriptor(cur(), k);
      return d ? { ...d, configurable: true } : undefined;
    },
  });
}

export const radius = {
  sm: 12,
  md: 20,
  lg: 24,
  xl: 28,
  panel: 38,
  pill: 99,
} as const;

export const space = {
  screenX: 20,
  screenTop: 16, // added on top of the safe-area inset
  gap: 16,
  section: 32,
} as const;

export const size = {
  iconButton: 48,
  tapMin: 44,
} as const;

/** Handoff easing: cubic-bezier(.2,.8,.2,1) */
export const easing = [0.2, 0.8, 0.2, 1] as const;

export type ColorName = keyof Palette;
