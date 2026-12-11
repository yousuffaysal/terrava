/**
 * TERRAVA design tokens, taken from `TERRAVA Handoff.md` §2 and the inline
 * styles in `TERRAVA App v3.dc.html`. Change values here, not in screens.
 */

export const colors = {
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
} as const;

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

export type ColorName = keyof typeof colors;
