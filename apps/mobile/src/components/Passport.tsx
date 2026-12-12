/**
 * The TERRAVA travel passport: a souvenir booklet, not an identity document.
 *
 * - PassportPreview: the open data page as it sits in Profile (photo, details,
 *   machine-readable lines, and on the right the ink stamps of places visited).
 * - PassportBook: tap the preview and the closed book appears, cover first; the
 *   pages turn on their spine like paper (drag or tap a side). It can be saved
 *   to Photos as an open-book picture.
 *
 * Everything that should look hand made (stamp rims, the verified seal) is
 * drawn from a seeded random walk, so each stamp keeps its own wobble, tilt and
 * place on the page across launches.
 */
import { Image, type ImageSource } from 'expo-image';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { Download, X } from 'lucide-react-native';
import { useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Modal, Platform, Pressable, View, useWindowDimensions, type ViewStyle } from 'react-native';
import { GestureDetector, GestureHandlerRootView, useExclusiveGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import Reanimated, { Easing, FadeIn, ZoomIn, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop, Text as SvgText, TextPath } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { captureRef } from 'react-native-view-shot';

import { Txt } from '@/components/Txt';
import pen from '@/data/bd-pen.json';
import { toBanglaDigits, useT } from '@/i18n';
import { labelFont } from '@/theme/fonts';

/* ------------------------------------------------------------------ data */

export type PassportEntry = {
  id: string;
  name: { bn: string; en: string };
  district: { bn: string; en: string } | null;
  date: string; // ISO day
  verified: boolean;
};

export type PassportHolder = {
  id: string;
  name: string;
  latinName: string | null;
  photo: ImageSource | number;
  home: string;
  issued: string; // ISO
  verified: boolean;
  verifiedOn: string | null;
  districts: number;
  divisions: number;
  places: number;
};

/* --------------------------------------------------------------- palette */

const PAPER = '#F4EEDC';
const PAPER_DEEP = '#EADFC4';
const LINE = '#2C7A5E';
const INK_TEXT = '#1D2A24';
const INK_SOFT = '#5F6B62';
const COVER = '#0D4F3F';
const COVER_DEEP = '#073428';
const GOLD = '#D8B862';
const SEAL = '#A8243A';
const INKS = ['#2B4C9B', '#A3263A', '#1E6E47', '#5E3A99', '#8A4B1E', '#1F5E7A'];
const MONO = Platform.select({ ios: 'Courier', android: 'monospace', default: 'monospace' });
const LABEL = labelFont(700);

/* ------------------------------------------------------------ randomness */

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

function rng(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A closed outline (circle, ellipse or rounded box) with a hand-pressed wobble. */
function blob(cx: number, cy: number, rx: number, ry: number, r: () => number, e = 2, amp = 0.6, n = 90) {
  const k = 2 / e;
  const phase = r() * 6.28;
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const wob = 1 + 0.012 * Math.sin(3 * a + phase);
    const x = cx + rx * wob * Math.sign(c) * Math.abs(c) ** k + (r() - 0.5) * amp;
    const y = cy + ry * wob * Math.sign(s) * Math.abs(s) ** k + (r() - 0.5) * amp;
    d += `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return `${d}Z`;
}

/** An octagon whose edges are drawn in short, slightly unsteady strokes. */
function octagon(cx: number, cy: number, rad: number, r: () => number, amp = 0.6) {
  let d = '';
  const pts: [number, number][] = [];
  for (let i = 0; i < 8; i++) {
    const a = Math.PI / 8 + (i / 8) * Math.PI * 2;
    pts.push([cx + rad * Math.cos(a), cy + rad * Math.sin(a)]);
  }
  pts.forEach(([x0, y0], i) => {
    const [x1, y1] = pts[(i + 1) % 8];
    for (let j = 0; j < 5; j++) {
      const t = j / 5;
      const x = x0 + (x1 - x0) * t + (r() - 0.5) * amp;
      const y = y0 + (y1 - y0) * t + (r() - 0.5) * amp;
      d += `${d ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
    }
  });
  return `${d}Z`;
}

/** Shapla (water lily): five pointed petals rising from one base point. */
function shapla(cx: number, cy: number, L: number) {
  const w = L * 0.34;
  const petal = `M0 0C${-w} ${-L * 0.35} ${-w * 0.8} ${-L * 0.8} 0 ${-L}C${w * 0.8} ${-L * 0.8} ${w} ${-L * 0.35} 0 0Z`;
  return [-66, -33, 0, 33, 66].map((deg) => ({ d: petal, transform: `translate(${cx} ${cy}) rotate(${deg})`, scale: deg === 0 ? 1 : 0.86 }));
}

/** Ink gaps and uneven pressure laid over a stamp so it never looks printed. */
function InkWear({ w, h, seed, paper = PAPER }: { w: number; h: number; seed: number; paper?: string }) {
  const r = rng(seed ^ 0x9e3779b9);
  const dots = Array.from({ length: Math.round((w * h) / 380) }, () => ({ x: r() * w, y: r() * h, rad: 0.35 + r() * 1.1 }));
  const a = r() * Math.PI * 2;
  const id = `wear${seed}`;
  return (
    <Svg width={w} height={h} style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
      <Defs>
        <LinearGradient id={id} x1={0.5 - Math.cos(a) / 2} y1={0.5 - Math.sin(a) / 2} x2={0.5 + Math.cos(a) / 2} y2={0.5 + Math.sin(a) / 2}>
          <Stop offset="0" stopColor={paper} stopOpacity={0} />
          <Stop offset="0.55" stopColor={paper} stopOpacity={0.08} />
          <Stop offset="1" stopColor={paper} stopOpacity={0.32} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={w} height={h} fill={`url(#${id})`} />
      {dots.map((p, i) => (
        <Circle key={i} cx={p.x} cy={p.y} r={p.rad} fill={paper} opacity={0.9} />
      ))}
    </Svg>
  );
}

/* ----------------------------------------------------------- formatting */

const BN_MONTHS = ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রি', 'মে', 'জুন', 'জুলা', 'আগ', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'];
const EN_MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

function dayParts(iso: string, lang: 'bn' | 'en') {
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
  const day = String(d.getDate()).padStart(2, '0');
  const year = String(d.getFullYear());
  return lang === 'bn'
    ? { day: toBanglaDigits(day), month: BN_MONTHS[d.getMonth()], year: toBanglaDigits(year) }
    : { day, month: EN_MONTHS[d.getMonth()], year };
}

const fmtDay = (iso: string, lang: 'bn' | 'en') => {
  const p = dayParts(iso, lang);
  return `${p.day} ${p.month} ${p.year}`;
};

const BN = /[ঀ-৿]/;
const fontOf = (s: string) => (BN.test(s) ? 'ui' : 'label') as 'ui' | 'label';

export const passportNumber = (id: string) => `TV${String(hash(id) % 10000000).padStart(7, '0')}`;

function mrzLines(h: PassportHolder) {
  const latin = (h.latinName ?? '')
    .normalize('NFD')
    .toUpperCase()
    .replace(/[^A-Z ]/g, '')
    .trim();
  const words = latin ? latin.split(/\s+/) : ['TERRAVA', 'TRAVELLER'];
  const surname = words.length > 1 ? words[words.length - 1] : words[0];
  const given = words.length > 1 ? words.slice(0, -1).join('<') : '';
  const l1 = `P<BGD${surname}<<${given}`.padEnd(44, '<').slice(0, 44);
  const d = new Date(h.issued);
  const ymd = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const no = passportNumber(h.id);
  const l2 = `${no}<${hash(no) % 10}BGD${ymd}${hash(ymd) % 10}<${String(h.districts).padStart(2, '0')}D${String(h.places).padStart(3, '0')}P`.padEnd(44, '<').slice(0, 44);
  return [l1, l2];
}

/* ---------------------------------------------------------------- stamps */

type StampKind = 'round' | 'oval' | 'rect' | 'oct';
const KINDS: StampKind[] = ['round', 'oval', 'rect', 'oct'];
const BOX: Record<StampKind, [number, number]> = { round: [100, 100], oval: [128, 84], rect: [126, 80], oct: [100, 100] };

const stampLook = (e: PassportEntry) => {
  const r = rng(hash(e.id + e.date));
  const kind = KINDS[Math.floor(r() * KINDS.length)];
  const ink = INKS[Math.floor(r() * INKS.length)];
  return { kind, ink, size: BOX[kind] };
};

/** One ink stamp for one visit. `u` scales it (1 = full size in the book). */
export function Stamp({ e, u = 1, paper = PAPER }: { e: PassportEntry; u?: number; paper?: string }) {
  const { lang } = useT();
  const seed = hash(e.id + e.date);
  const { kind, ink, size } = stampLook(e);
  const [w, h] = size;
  const parts = dayParts(e.date, lang);
  const name = e.name[lang] || e.name.en;
  const district = e.district ? e.district[lang] : lang === 'bn' ? 'বাংলাদেশ' : 'BANGLADESH';
  const top = e.name.en.toUpperCase().slice(0, 17);
  const bottom = (e.district?.en ?? 'Bangladesh').toUpperCase();

  const art = useMemo(() => {
    const r = rng(seed);
    switch (kind) {
      case 'round':
        return [blob(50, 50, 46, 46, r, 2, 0.9), blob(50, 50, 40, 40, r, 2, 0.6)];
      case 'oval':
        return [blob(64, 42, 61, 39, r, 2, 0.9), blob(64, 42, 55, 33, r, 2, 0.6)];
      case 'rect':
        return [blob(63, 40, 60, 37, r, 7, 0.9, 120), blob(63, 40, 54, 31, r, 7, 0.6, 120)];
      default:
        return [octagon(50, 50, 47, r, 0.9), octagon(50, 50, 41, r, 0.6)];
    }
  }, [kind, seed]);

  const T = (s: string, size: number, extra?: object) => (
    <Txt size={size * u} weight={800} font={fontOf(s)} color={ink} align="center" numberOfLines={1} style={[{ letterSpacing: BN.test(s) ? 0 : 0.8 * u, lineHeight: size * u * 1.25 }, extra]}>
      {s}
    </Txt>
  );

  return (
    <View style={{ width: w * u, height: h * u, opacity: e.verified ? 0.88 : 0.66 }}>
      <Svg width={w * u} height={h * u} viewBox={`0 0 ${w} ${h}`} style={{ position: 'absolute' }}>
        <Path d={art[0]} stroke={ink} strokeWidth={2.4} fill="none" />
        <Path d={art[0]} stroke={ink} strokeWidth={1} fill="none" opacity={0.35} transform="translate(0.8 0.6)" />
        <Path d={art[1]} stroke={ink} strokeWidth={1.1} fill="none" />
        {kind === 'round' && (
          <>
            <Defs>
              <Path id={`top${seed}`} d="M17 50a33 33 0 0 1 66 0" />
              <Path id={`bot${seed}`} d="M12 50a38 38 0 0 0 76 0" />
            </Defs>
            <SvgText fill={ink} fontSize={8} fontFamily={LABEL} letterSpacing={1.1} textAnchor="middle">
              <TextPath href={`#top${seed}`} startOffset="50%">
                {top}
              </TextPath>
            </SvgText>
            <SvgText fill={ink} fontSize={7.4} fontFamily={LABEL} letterSpacing={1.4} textAnchor="middle">
              <TextPath href={`#bot${seed}`} startOffset="50%">
                {bottom}
              </TextPath>
            </SvgText>
          </>
        )}
        {kind === 'rect' && <Path d="M14 14l9 5-9 5z" fill={ink} />}
        {e.verified && <Path d={star(kind === 'round' ? 50 : kind === 'oct' ? 50 : w - 16, kind === 'round' ? 70 : kind === 'oct' ? 80 : 16, 4.2)} fill={ink} />}
      </Svg>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', paddingHorizontal: (kind === 'round' || kind === 'oct' ? 20 : 14) * u }}>
        {kind === 'round' && (
          <>
            {T(`${parts.day} ${parts.month}`, 11)}
            {T(parts.year, 8)}
          </>
        )}
        {kind === 'oval' && (
          <>
            {T(name, 10.5)}
            {T(`${parts.day} ${parts.month} ${parts.year}`, 8.5, { fontFamily: MONO })}
            {T(district, 7)}
          </>
        )}
        {kind === 'rect' && (
          <>
            {T(lang === 'bn' ? 'প্রবেশ' : 'ENTRY', 7)}
            {T(name, 10.5)}
            {T(`${parts.day} ${parts.month} ${parts.year}`, 8.5)}
          </>
        )}
        {kind === 'oct' && (
          <>
            {T(district, 10)}
            {T(`${parts.day} ${parts.month}`, 9)}
            {T(name, 6.8)}
          </>
        )}
      </View>
      <InkWear w={w * u} h={h * u} seed={seed} paper={paper} />
    </View>
  );
}

function star(cx: number, cy: number, R: number) {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 ? R * 0.45 : R;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    d += `${i ? 'L' : 'M'}${(cx + rad * Math.cos(a)).toFixed(2)} ${(cy + rad * Math.sin(a)).toFixed(2)}`;
  }
  return `${d}Z`;
}

/** The verified-traveller seal, stamped across the photo and the text. */
export function VerifiedSeal({ size, date, seed = 7 }: { size: number; date: string | null; seed?: number }) {
  const { lang } = useT();
  const art = useMemo(() => {
    const r = rng(seed * 31 + 5);
    return { outer: blob(60, 60, 56, 56, r, 2, 1.1), inner: blob(60, 60, 49, 49, r, 2, 0.7), core: blob(60, 60, 33, 33, r, 2, 0.6) };
  }, [seed]);
  const k = size / 120;
  return (
    <View style={{ width: size, height: size, opacity: 0.84 }} pointerEvents="none">
      <Svg width={size} height={size} viewBox="0 0 120 120" style={{ position: 'absolute' }}>
        <Defs>
          <Path id={`seal${seed}`} d="M60 101a41 41 0 1 1 0.01 0" />
        </Defs>
        <Path d={art.outer} stroke={SEAL} strokeWidth={3} fill="none" />
        <Path d={art.outer} stroke={SEAL} strokeWidth={1.2} fill="none" opacity={0.3} transform="translate(1 -0.7)" />
        <Path d={art.inner} stroke={SEAL} strokeWidth={1} fill="none" />
        <Path d={art.core} stroke={SEAL} strokeWidth={1.3} fill="none" />
        <SvgText fill={SEAL} fontSize={7.6} fontFamily={LABEL} letterSpacing={1.05}>
          <TextPath href={`#seal${seed}`} startOffset="5%">
            VERIFIED TRAVELLER · TERRAVA · BANGLADESH
          </TextPath>
        </SvgText>
        <Path d={star(60, 104.5, 3.6)} fill={SEAL} />
        {shapla(60, 54, 15).map((p, i) => (
          <Path key={i} d={p.d} transform={`${p.transform} scale(${p.scale})`} fill={SEAL} opacity={i === 2 ? 1 : 0.85} />
        ))}
      </Svg>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 62 * k, alignItems: 'center' }}>
        <Txt size={10.5 * k} weight={800} font={lang === 'bn' ? 'ui' : 'label'} color={SEAL} style={{ letterSpacing: lang === 'bn' ? 0 : 1 * k, lineHeight: 13 * k }}>
          {lang === 'bn' ? 'যাচাইকৃত' : 'VERIFIED'}
        </Txt>
        {date && (
          <Txt size={7 * k} weight={700} font="label" color={SEAL} style={{ lineHeight: 9 * k }}>
            {fmtDay(date, lang)}
          </Txt>
        )}
      </View>
      <InkWear w={size} h={size} seed={seed * 97} />
    </View>
  );
}

/* --------------------------------------------------------------- paper */

/** Security background: a guilloche rosette, fine wave lines and the country's outline. */
function Guilloche({ w, h, cx, cy }: { w: number; h: number; cx: number; cy: number }) {
  const R = Math.max(w, h) * 0.42;
  const rings = Array.from({ length: 30 }, (_, i) => i * 6);
  const waves = Array.from({ length: Math.ceil(h / 9) }, (_, i) => i * 9 + 4);
  const wave = (y: number) => {
    let d = `M0 ${y}`;
    for (let x = 0; x <= w; x += 8) d += `L${x} ${(y + Math.sin(x / 13 + y / 21) * 1.6).toFixed(1)}`;
    return d;
  };
  const s = (h * 0.7) / 1031;
  return (
    <Svg width={w} height={h} style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
      {waves.map((y) => (
        <Path key={y} d={wave(y)} stroke={LINE} strokeWidth={0.45} opacity={0.09} fill="none" />
      ))}
      <G transform={`translate(${cx} ${cy})`} opacity={0.12}>
        {rings.map((deg) => (
          <Path key={deg} d={`M${-R} 0a${R} ${R * 0.34} 0 1 0 ${2 * R} 0a${R} ${R * 0.34} 0 1 0 ${-2 * R} 0`} stroke={LINE} strokeWidth={0.5} fill="none" transform={`rotate(${deg})`} />
        ))}
      </G>
      <G transform={`translate(${cx - 396 * s} ${cy - 540 * s}) scale(${s})`} opacity={0.07}>
        <Path d={pen.main} fill={LINE} />
        <Path d={pen.islands} fill={LINE} />
      </G>
    </Svg>
  );
}

/** A running kantha stitch with small diamonds, the edge of every page. */
function KanthaEdge({ w, y, color = LINE, opacity = 0.5 }: { w: number; y: number; color?: string; opacity?: number }) {
  const n = Math.floor((w - 24) / 14);
  return (
    <Svg width={w} height={10} style={{ position: 'absolute', left: 0, top: y }} pointerEvents="none">
      <Path d={`M12 5H${w - 12}`} stroke={color} strokeWidth={0.8} strokeDasharray="4 3" opacity={opacity} />
      {Array.from({ length: n }, (_, i) => {
        const x = 12 + 7 + i * 14;
        return <Path key={i} d={`M${x} 2l3 3-3 3-3-3z`} fill={color} opacity={opacity * 0.9} />;
      })}
    </Svg>
  );
}

function Field({ k, en, v, u, strong }: { k: string; en: string; v: string; u: number; strong?: boolean }) {
  const { lang } = useT();
  return (
    <View style={{ gap: 1 * u }}>
      <Txt size={7.5 * u} weight={600} font="label" color={INK_SOFT} numberOfLines={1} style={{ letterSpacing: 0.4 * u }}>
        {lang === 'bn' ? `${k} / ${en}` : en}
      </Txt>
      <Txt size={(strong ? 14 : 11.5) * u} weight={strong ? 800 : 700} font={fontOf(v)} color={INK_TEXT} numberOfLines={1}>
        {v}
      </Txt>
    </View>
  );
}

function Mrz({ h, u }: { h: PassportHolder; u: number }) {
  return (
    <View style={{ paddingHorizontal: 12 * u, paddingVertical: 6 * u, backgroundColor: 'rgba(255,255,255,0.45)', gap: 1 }}>
      {mrzLines(h).map((l) => (
        <Txt key={l} size={9.6 * u} weight={700} color={INK_TEXT} numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: MONO, letterSpacing: 0.6 * u }}>
          {l}
        </Txt>
      ))}
    </View>
  );
}

function PageHeader({ u, right }: { u: number; right?: ReactNode }) {
  const { lang } = useT();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14 * u, paddingTop: 16 * u }}>
      <View>
        <Txt size={12.5 * u} weight={800} color={COVER} style={{ lineHeight: 16 * u }}>
          {lang === 'bn' ? 'ভ্রমণ পাসপোর্ট' : 'TRAVEL PASSPORT'}
        </Txt>
        <Txt size={6.8 * u} weight={700} font="label" color={INK_SOFT} style={{ letterSpacing: 2 * u }}>
          {lang === 'bn' ? 'TRAVEL PASSPORT · BANGLADESH' : 'BANGLADESH · TERRAVA'}
        </Txt>
      </View>
      {right ?? (
        <Image source={require('../../assets/brand/terrava-wordmark.png')} style={{ width: 70 * u, height: 17 * u }} contentFit="contain" tintColor={COVER} accessibilityLabel="TERRAVA" />
      )}
    </View>
  );
}

/* --------------------------------------------------------- data page */

/** Seeded spots for stamps inside a box, kept apart so they overlap only a little. */
function scatter(n: number, w: number, h: number, seed: number, minGap: number) {
  const r = rng(seed);
  const out: { x: number; y: number; rot: number }[] = [];
  for (let i = 0; i < n; i++) {
    let best = { x: r() * w, y: r() * h };
    let bestD = -1;
    for (let t = 0; t < 14; t++) {
      const c = { x: r() * w, y: r() * h };
      const d = Math.min(...out.map((o) => Math.hypot(o.x - c.x, o.y - c.y)), 1e9);
      if (d > bestD) {
        best = c;
        bestD = d;
      }
      if (d > minGap) break;
    }
    out.push({ ...best, rot: (r() - 0.5) * 44 });
  }
  return out;
}

function Photo({ h, w, ht, u }: { h: PassportHolder; w: number; ht: number; u: number }) {
  return (
    <View style={{ width: w, height: ht, padding: 2 * u, backgroundColor: '#fff', borderWidth: 0.6, borderColor: 'rgba(0,0,0,0.25)' }}>
      <Image source={h.photo} style={{ flex: 1, backgroundColor: PAPER_DEEP }} contentFit="cover" />
    </View>
  );
}

/** The landscape data page shown in Profile and in the saved picture. */
export function DataPageWide({ h, entries, w }: { h: PassportHolder; entries: PassportEntry[]; w: number }) {
  const { t, lang, n } = useT();
  const u = w / 340;
  const H = Math.round(w * 0.7);
  const pw = 76 * u;
  const ph = 98 * u;
  const zoneX = 196 * u;
  const zoneW = w - zoneX - 6 * u;
  const zoneH = H - 92 * u;
  const shown = entries.slice(0, 5);
  const spots = scatter(shown.length, Math.max(1, zoneW - 64 * u), Math.max(1, zoneH - 50 * u), hash(h.id), 54 * u);
  return (
    <View style={{ width: w, height: H, backgroundColor: PAPER, overflow: 'hidden' }}>
      <Guilloche w={w} h={H} cx={w * 0.42} cy={H * 0.52} />
      <KanthaEdge w={w} y={4 * u} />
      <PageHeader u={u} />
      <View style={{ flexDirection: 'row', paddingHorizontal: 14 * u, paddingTop: 10 * u, gap: 12 * u }}>
        <Photo h={h} w={pw} ht={ph} u={u} />
        <View style={{ width: 98 * u, gap: 5 * u }}>
          <Field k="নাম" en="Name" v={h.name} u={u} strong />
          <Field k="বাসস্থান" en="Home" v={h.home || t('বাংলাদেশ')} u={u} />
          <Field k="ইস্যু" en="Issued" v={fmtDay(h.issued, lang)} u={u} />
          <Field k="জেলা" en="Districts" v={`${n(h.districts)} / ${n(64)}`} u={u} />
        </View>
      </View>
      <View style={{ position: 'absolute', left: zoneX, top: 44 * u, width: zoneW, height: zoneH }}>
        {shown.map((e, i) => {
          const u2 = 0.56 * u;
          const [sw, sh] = stampLook(e).size;
          return (
            <View key={e.id + e.date} style={{ position: 'absolute', left: spots[i].x + 32 * u - (sw * u2) / 2, top: spots[i].y + 25 * u - (sh * u2) / 2, transform: [{ rotate: `${spots[i].rot}deg` }] }}>
              <Stamp e={e} u={u2} />
            </View>
          );
        })}
        {entries.length > shown.length && (
          <Txt size={9 * u} weight={800} font="label" color={INK_SOFT} style={{ position: 'absolute', right: 6 * u, bottom: 0 }}>
            {`+${n(entries.length - shown.length)}`}
          </Txt>
        )}
        {entries.length === 0 && (
          <View style={{ flex: 1, margin: 6 * u, borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(44,122,94,0.45)', borderRadius: 10 * u, alignItems: 'center', justifyContent: 'center', padding: 8 * u }}>
            <Txt size={9.5 * u} weight={600} color={INK_SOFT} align="center">
              {t('প্রথম চেক-ইনে এখানে সিল পড়বে')}
            </Txt>
          </View>
        )}
      </View>
      {h.verified && (
        <View style={{ position: 'absolute', left: 14 * u + pw - 40 * u, top: 44 * u + ph - 56 * u, transform: [{ rotate: '-14deg' }] }}>
          <VerifiedSeal size={88 * u} date={h.verifiedOn} seed={hash(h.id) % 1000} />
        </View>
      )}
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}>
        <Mrz h={h} u={u} />
      </View>
    </View>
  );
}

/** The portrait data page inside the book. */
function DataPage({ h, w, ht }: { h: PassportHolder; w: number; ht: number }) {
  const { t, lang, n } = useT();
  const u = w / 320;
  const pw = 104 * u;
  const ph = 134 * u;
  return (
    <View style={{ width: w, height: ht, backgroundColor: PAPER, overflow: 'hidden' }}>
      <Guilloche w={w} h={ht} cx={w * 0.6} cy={ht * 0.44} />
      <KanthaEdge w={w} y={4 * u} />
      <PageHeader u={u} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 14 * u, marginTop: 12 * u }}>
        <Field k="ধরন" en="Type" v="P" u={u} />
        <Field k="কোড" en="Code" v="BGD" u={u} />
        <Field k="নম্বর" en="Passport No." v={passportNumber(h.id)} u={u} />
      </View>
      <View style={{ flexDirection: 'row', paddingHorizontal: 14 * u, marginTop: 12 * u, gap: 12 * u }}>
        <Photo h={h} w={pw} ht={ph} u={u} />
        <View style={{ flex: 1, gap: 7 * u }}>
          <Field k="নাম" en="Name" v={h.name} u={u} strong />
          <Field k="জাতীয়তা" en="Nationality" v={lang === 'bn' ? 'বাংলাদেশি' : 'BANGLADESHI'} u={u} />
          <Field k="বাসস্থান" en="Home" v={h.home || t('বাংলাদেশ')} u={u} />
          <Field k="ইস্যুর তারিখ" en="Date of issue" v={fmtDay(h.issued, lang)} u={u} />
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 14 * u, marginTop: 12 * u, gap: 12 * u }}>
        <View style={{ flex: 1 }}>
          <Txt size={7.5 * u} weight={600} font="label" color={INK_SOFT} style={{ letterSpacing: 0.4 * u }}>
            {lang === 'bn' ? 'স্বাক্ষর / Signature' : 'Signature'}
          </Txt>
          <Txt size={19 * u} weight={500} color="#1B3A8C" numberOfLines={1} style={{ fontStyle: 'italic', transform: [{ rotate: '-3deg' }], marginTop: 2 * u }}>
            {h.name}
          </Txt>
          <Svg width={150 * u} height={8 * u} viewBox="0 0 150 8">
            <Path d="M2 5C30 2 60 7 92 4S140 3 148 5" stroke="#1B3A8C" strokeWidth={1} fill="none" opacity={0.7} />
          </Svg>
        </View>
        <View style={{ width: 46 * u, height: 58 * u, opacity: 0.22 }}>
          <Image source={h.photo} style={{ flex: 1 }} contentFit="cover" />
        </View>
      </View>
      <View style={{ flexDirection: 'row', marginHorizontal: 14 * u, marginTop: 14 * u, borderTopWidth: 0.6, borderBottomWidth: 0.6, borderColor: 'rgba(44,122,94,0.4)', paddingVertical: 8 * u }}>
        {[
          [`${n(h.districts)}/${n(64)}`, t('জেলা')],
          [`${n(h.divisions)}/${n(8)}`, t('বিভাগ')],
          [n(h.places), t('জায়গা')],
        ].map(([v, k]) => (
          <View key={k} style={{ flex: 1, alignItems: 'center' }}>
            <Txt size={16 * u} weight={800} font="label" color={COVER}>
              {v}
            </Txt>
            <Txt size={8.5 * u} weight={600} color={INK_SOFT}>
              {k}
            </Txt>
          </View>
        ))}
      </View>
      {h.verified ? (
        <View style={{ position: 'absolute', left: 14 * u + pw - 52 * u, top: 128 * u + ph - 70 * u, transform: [{ rotate: '-13deg' }] }}>
          <VerifiedSeal size={120 * u} date={h.verifiedOn} seed={hash(h.id) % 1000} />
        </View>
      ) : (
        <View style={{ position: 'absolute', right: 16 * u, top: 300 * u, transform: [{ rotate: '-6deg' }], borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(95,107,98,0.6)', paddingHorizontal: 8 * u, paddingVertical: 4 * u }}>
          <Txt size={8.5 * u} weight={700} color={INK_SOFT}>
            {t('যাচাইয়ের অপেক্ষায়: কোনো জায়গায় গিয়ে চেক-ইন করুন')}
          </Txt>
        </View>
      )}
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}>
        <Mrz h={h} u={u} />
      </View>
    </View>
  );
}

/* --------------------------------------------------------- visa pages */

const PER_PAGE = 6;

function VisaPage({ entries, w, ht, page, seed }: { entries: PassportEntry[]; w: number; ht: number; page: number; seed: number }) {
  const { t, n, lang } = useT();
  const u = w / 320;
  const r = rng(seed + page * 101);
  const cw = (w - 20 * u) / 2;
  const ch = (ht - 96 * u) / 3;
  return (
    <View style={{ width: w, height: ht, backgroundColor: PAPER, overflow: 'hidden' }}>
      <Guilloche w={w} h={ht} cx={w * (0.3 + r() * 0.4)} cy={ht * (0.35 + r() * 0.3)} />
      <KanthaEdge w={w} y={4 * u} />
      <PageHeader
        u={u}
        right={
          <Txt size={(lang === 'bn' ? 10 : 8) * u} weight={800} color={INK_SOFT} style={{ letterSpacing: lang === 'bn' ? 0 : 2 * u }}>
            {t('ভ্রমণ সিল')}
          </Txt>
        }
      />
      {entries.map((e, i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const [sw, sh] = stampLook(e).size;
        const s = (0.95 + r() * 0.15) * u;
        const x = 10 * u + col * cw + cw / 2 + (r() - 0.5) * cw * 0.3 - (sw * s) / 2;
        const y = 56 * u + row * ch + ch / 2 + (r() - 0.5) * ch * 0.3 - (sh * s) / 2;
        return (
          <View key={e.id + e.date} style={{ position: 'absolute', left: x, top: y, transform: [{ rotate: `${(r() - 0.5) * 40}deg` }] }}>
            <Stamp e={e} u={s} />
          </View>
        );
      })}
      {entries.length === 0 && (
        <View style={{ position: 'absolute', left: 30 * u, right: 30 * u, top: ht * 0.3, height: ht * 0.34, borderWidth: 1.2, borderStyle: 'dashed', borderColor: 'rgba(44,122,94,0.45)', borderRadius: 16 * u, alignItems: 'center', justifyContent: 'center', padding: 18 * u }}>
          <Txt size={13 * u} weight={700} color={INK_TEXT} align="center">
            {t('প্রথম চেক-ইনে এখানে সিল পড়বে')}
          </Txt>
        </View>
      )}
      <Txt size={9 * u} weight={700} font="label" color={INK_SOFT} align="center" style={{ position: 'absolute', left: 0, right: 0, bottom: 10 * u }}>
        {n(page + 2)}
      </Txt>
    </View>
  );
}

/* ---------------------------------------------------------- the cover */

function LeatherGrain({ w, h, seed }: { w: number; h: number; seed: number }) {
  const r = rng(seed);
  const dots = Array.from({ length: 420 }, () => ({ x: r() * w, y: r() * h, rad: 0.3 + r() * 0.9, light: r() > 0.5 }));
  return (
    <Svg width={w} height={h} style={{ position: 'absolute' }} pointerEvents="none">
      <Defs>
        <LinearGradient id="coverShade" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#fff" stopOpacity={0.1} />
          <Stop offset="0.45" stopColor="#fff" stopOpacity={0} />
          <Stop offset="1" stopColor="#000" stopOpacity={0.25} />
        </LinearGradient>
        <LinearGradient id="coverSpine" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#000" stopOpacity={0.45} />
          <Stop offset="1" stopColor="#000" stopOpacity={0} />
        </LinearGradient>
      </Defs>
      {dots.map((d, i) => (
        <Circle key={i} cx={d.x} cy={d.y} r={d.rad} fill={d.light ? '#fff' : '#000'} opacity={d.light ? 0.05 : 0.12} />
      ))}
      <Rect x={0} y={0} width={w} height={h} fill="url(#coverShade)" />
      <Rect x={0} y={0} width={18} height={h} fill="url(#coverSpine)" />
      <Path d={`M16 0V${h}`} stroke="#000" strokeOpacity={0.35} strokeWidth={1} />
      <Path d={`M17.5 0V${h}`} stroke="#fff" strokeOpacity={0.08} strokeWidth={1} />
    </Svg>
  );
}

/** Gilt nakshi border: a rule, a running stitch and a small flower at each corner. */
function GiltBorder({ w, h }: { w: number; h: number }) {
  const flower = (x: number, y: number) =>
    [0, 90, 180, 270].map((deg) => <Path key={`${x}${y}${deg}`} d="M0 0C-2.4 -3 -2 -6.5 0 -8C2 -6.5 2.4 -3 0 0Z" fill={GOLD} transform={`translate(${x} ${y}) rotate(${deg + 45})`} />);
  const L = 28;
  const T = 14;
  const R = w - 14;
  const B = h - 14;
  return (
    <Svg width={w} height={h} style={{ position: 'absolute' }} pointerEvents="none">
      <Rect x={L} y={T} width={R - L} height={B - T} stroke={GOLD} strokeWidth={0.9} fill="none" opacity={0.8} />
      <Rect x={L + 5} y={T + 5} width={R - L - 10} height={B - T - 10} stroke={GOLD} strokeWidth={0.8} strokeDasharray="5 3.5" fill="none" opacity={0.6} />
      {flower(L, T)}
      {flower(R, T)}
      {flower(L, B)}
      {flower(R, B)}
    </Svg>
  );
}

/** Crest: a ring of kantha petals around the country's outline, sun rising above it. */
function Crest({ size }: { size: number }) {
  const s = (size * 0.5) / 1031;
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <G transform={`translate(${size / 2} ${size / 2})`}>
        {Array.from({ length: 36 }, (_, i) => (
          <Path key={i} d={`M0 ${-size * 0.4}C-2.6 ${-size * 0.43} -2.2 ${-size * 0.47} 0 ${-size * 0.49}C2.2 ${-size * 0.47} 2.6 ${-size * 0.43} 0 ${-size * 0.4}Z`} fill={GOLD} transform={`rotate(${i * 10})`} />
        ))}
        <Circle r={size * 0.375} stroke={GOLD} strokeWidth={1.4} fill="none" />
        <Circle r={size * 0.35} stroke={GOLD} strokeWidth={0.6} fill="none" strokeDasharray="2 2.5" />
      </G>
      <Circle cx={size * 0.66} cy={size * 0.34} r={size * 0.055} fill={GOLD} />
      <G transform={`translate(${size / 2 - 396 * s} ${size / 2 - 520 * s}) scale(${s})`}>
        <Path d={pen.main} fill={GOLD} />
        <Path d={pen.islands} fill={GOLD} />
      </G>
    </Svg>
  );
}

function Cover({ w, ht }: { w: number; ht: number }) {
  const { lang } = useT();
  return (
    <View style={{ width: w, height: ht, backgroundColor: COVER, overflow: 'hidden', alignItems: 'center' }}>
      <View style={{ ...abs, backgroundColor: COVER_DEEP, opacity: 0.35 }} />
      <LeatherGrain w={w} h={ht} seed={42} />
      <GiltBorder w={w} h={ht} />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'space-between', paddingTop: ht * 0.1, paddingBottom: ht * 0.075, paddingLeft: 14 }}>
        <View style={{ alignItems: 'center', gap: 4 }}>
          <Txt size={w * 0.075} weight={800} color={GOLD} style={{ lineHeight: w * 0.1 }}>
            {lang === 'bn' ? 'ভ্রমণ পাসপোর্ট' : 'TRAVEL PASSPORT'}
          </Txt>
          <Txt size={w * 0.032} weight={700} font="label" color={GOLD} style={{ letterSpacing: w * 0.012, opacity: 0.85 }}>
            {lang === 'bn' ? 'TRAVEL PASSPORT' : 'ভ্রমণ পাসপোর্ট'}
          </Txt>
        </View>
        <Crest size={w * 0.52} />
        <View style={{ alignItems: 'center', gap: ht * 0.03 }}>
          <Image source={require('../../assets/brand/terrava-wordmark.png')} style={{ width: w * 0.44, height: w * 0.11 }} contentFit="contain" tintColor={GOLD} accessibilityLabel="TERRAVA" />
          <Txt size={w * 0.03} weight={700} font="label" color={GOLD} style={{ letterSpacing: w * 0.01, opacity: 0.8 }}>
            BANGLADESH · বাংলাদেশ
          </Txt>
        </View>
      </View>
    </View>
  );
}

function BackCover({ w, ht }: { w: number; ht: number }) {
  const { t } = useT();
  return (
    <View style={{ width: w, height: ht, backgroundColor: COVER, overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end', paddingBottom: ht * 0.1 }}>
      <LeatherGrain w={w} h={ht} seed={77} />
      <Image source={require('../../assets/brand/terrava-wordmark.png')} style={{ width: w * 0.3, height: w * 0.075, opacity: 0.85 }} contentFit="contain" tintColor={GOLD} accessibilityLabel="TERRAVA" />
      <Txt size={9.5} weight={600} color={GOLD} align="center" style={{ marginTop: 10, paddingHorizontal: 40, opacity: 0.75 }}>
        {t('এটি TERRAVA-র ভ্রমণ স্মারক, সরকারি পরিচয়পত্র নয়।')}
      </Txt>
    </View>
  );
}

const abs: ViewStyle = { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 };

/* ------------------------------------------------------------ preview */

export function PassportPreview({ holder, entries, onOpen }: { holder: PassportHolder; entries: PassportEntry[]; onOpen: () => void }) {
  const { t } = useT();
  const { width } = useWindowDimensions();
  const w = Math.min(width - 40, 460);
  return (
    <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={t('ভ্রমণ পাসপোর্ট খুলুন')}>
      {({ pressed }) => (
        <View style={{ transform: [{ scale: pressed ? 0.985 : 1 }] }}>
          {/* pages under the open one, and the cover's edge */}
          <View style={{ position: 'absolute', left: -4, right: -4, top: 4, bottom: -6, backgroundColor: COVER, borderRadius: 10 }} />
          <View style={{ position: 'absolute', left: 0, right: 0, top: 3, bottom: -3, backgroundColor: PAPER_DEEP, borderRadius: 4 }} />
          <View style={{ borderRadius: 4, overflow: 'hidden' }}>
            <DataPageWide h={holder} entries={entries} w={w} />
          </View>
        </View>
      )}
    </Pressable>
  );
}

/* ---------------------------------------------------------------- book */

function Leaf({ i, pos, w, ht, back, radius, children }: { i: number; pos: SharedValue<number>; w: number; ht: number; back: string; radius: number; children: ReactNode }) {
  const turn = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, pos.value - i));
    return { transform: [{ perspective: 1600 }, { rotateY: `${-180 * p}deg` }] };
  });
  const backFace = useAnimatedStyle(() => ({ opacity: pos.value - i > 0.5 ? 1 : 0 }));
  const shade = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, pos.value - i));
    return { opacity: Math.sin(p * Math.PI) * 0.4 };
  });
  return (
    <Reanimated.View
      style={[
        { position: 'absolute', left: 0, top: 0, width: w, height: ht, zIndex: 100 - i, transformOrigin: 'left center', borderTopRightRadius: radius, borderBottomRightRadius: radius, overflow: 'hidden' },
        turn,
      ]}
    >
      {children}
      <Reanimated.View style={[abs, { backgroundColor: back }, backFace]} pointerEvents="none" />
      <Reanimated.View style={[abs, { backgroundColor: '#000' }, shade]} pointerEvents="none" />
    </Reanimated.View>
  );
}

export function PassportBook({ visible, onClose, holder, entries }: { visible: boolean; onClose: () => void; holder: PassportHolder; entries: PassportEntry[] }) {
  const { t, lang } = useT();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const w = Math.min(width - 56, 380, (height - insets.top - insets.bottom - 190) / 1.42);
  const ht = Math.round(w * 1.42);
  const pos = useSharedValue(0);
  const start = useSharedValue(0);
  const vel = useSharedValue(0);
  const [page, setPage] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const shot = useRef<ComponentRef<typeof View>>(null);

  const visaChunks = useMemo(() => {
    const out: PassportEntry[][] = [];
    for (let i = 0; i < entries.length; i += PER_PAGE) out.push(entries.slice(i, i + PER_PAGE));
    return out.length ? out : [[]];
  }, [entries]);
  const seed = hash(holder.id);

  const pages: { el: ReactNode; back: string; radius: number }[] = [
    { el: <Cover w={w} ht={ht} />, back: '#E7DDC3', radius: 12 },
    { el: <DataPage h={holder} w={w} ht={ht} />, back: PAPER, radius: 6 },
    ...visaChunks.map((c, i) => ({ el: <VisaPage entries={c} w={w} ht={ht} page={i} seed={seed} />, back: PAPER, radius: 6 })),
    { el: <BackCover w={w} ht={ht} />, back: COVER, radius: 12 },
  ];
  const last = pages.length - 1;

  const go = (to: number) => {
    const target = Math.max(0, Math.min(last, to));
    pos.value = withTiming(target, { duration: 760, easing: Easing.inOut(Easing.cubic) });
    setPage(target);
  };

  const pan = usePanGesture({
    activeOffsetX: [-12, 12],
    onActivate: () => {
      'worklet';
      start.set(pos.get());
    },
    onUpdate: (e) => {
      'worklet';
      vel.set(e.velocityX);
      const base = Math.round(start.get());
      const next = start.get() - e.translationX / (w * 0.9);
      pos.set(Math.max(Math.max(0, base - 1), Math.min(Math.min(last, base + 1), next)));
    },
    onDeactivate: () => {
      'worklet';
      const base = Math.round(start.get());
      let target = Math.round(pos.get() - vel.get() / 2600);
      target = Math.max(Math.max(0, base - 1), Math.min(Math.min(last, base + 1), target));
      pos.set(withTiming(target, { duration: 520, easing: Easing.out(Easing.cubic) }));
      scheduleOnRN(setPage, target);
    },
  });
  const tap = useTapGesture({
    onActivate: (e) => {
      'worklet';
      const target = Math.max(0, Math.min(last, Math.round(pos.get()) + (e.x > w * 0.4 ? 1 : -1)));
      pos.set(withTiming(target, { duration: 760, easing: Easing.inOut(Easing.cubic) }));
      scheduleOnRN(setPage, target);
    },
  });
  const gesture = useExclusiveGestures(pan, tap);

  const close = () => {
    pos.value = 0;
    setPage(0);
    setNote(null);
    onClose();
  };

  async function download() {
    setBusy(true);
    setNote(null);
    try {
      const uri = await captureRef(shot, { format: 'png', width: 1080, height: 1350, result: 'tmpfile' });
      if (Platform.OS === 'web') throw new Error('web');
      const perm = await MediaLibrary.requestPermissionsAsync(true);
      if (perm.granted) {
        await MediaLibrary.Asset.create(uri.startsWith('file://') ? uri : `file://${uri}`);
        setNote(t('পাসপোর্টের ছবি গ্যালারিতে সেভ হয়েছে।'));
      } else if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: t('ভ্রমণ পাসপোর্ট') });
      } else {
        setNote(t('ছবি সেভ করতে Photos-এর অনুমতি দিন (Settings)।'));
      }
    } catch {
      setNote(t('সেভ করা গেল না। আবার চেষ্টা করুন।'));
    } finally {
      setBusy(false);
    }
  }

  const EXP_W = 360;
  const spreadW = EXP_W - 40;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close} statusBarTranslucent>
      <GestureHandlerRootView style={{ flex: 1 }}>
        {/* The picture that gets saved: the passport held open, data page above, stamps below. */}
        <View ref={shot} collapsable={false} style={{ position: 'absolute', left: 0, top: 0, width: EXP_W, height: 450, backgroundColor: COVER_DEEP, alignItems: 'center', justifyContent: 'center', gap: 0 }}>
          <LeatherGrain w={EXP_W} h={450} seed={9} />
          <View style={{ padding: 6, backgroundColor: COVER, borderRadius: 10 }}>
            <DataPageWide h={holder} entries={entries} w={spreadW} />
            <View style={{ height: 2, backgroundColor: 'rgba(0,0,0,0.25)' }} />
            <StampStrip entries={entries} w={spreadW} seed={seed} />
          </View>
          <Image source={require('../../assets/brand/terrava-wordmark.png')} style={{ width: 90, height: 22, marginTop: 10 }} contentFit="contain" tintColor={GOLD} accessibilityLabel="TERRAVA" />
        </View>

        <Reanimated.View entering={FadeIn.duration(260)} style={{ ...abs, backgroundColor: '#06120F' }} />
        <View style={{ flex: 1, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16, alignItems: 'center' }}>
          <View style={{ alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18 }}>
            <Pressable onPress={close} hitSlop={12} accessibilityRole="button" accessibilityLabel={t('বন্ধ করুন')} style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center' }}>
              <X size={20} color="#fff" strokeWidth={2.4} />
            </Pressable>
            <Txt size={13} weight={700} color="rgba(255,255,255,0.7)">
              {t('পাতা উল্টাতে সোয়াইপ বা ট্যাপ করুন')}
            </Txt>
            <View style={{ width: 42 }} />
          </View>

          <View style={{ flex: 1, justifyContent: 'center' }}>
            <Reanimated.View entering={ZoomIn.duration(420).easing(Easing.out(Easing.cubic))} style={{ width: w, height: ht }}>
              {/* page edges under the book */}
              <View style={{ position: 'absolute', left: 3, top: 5, width: w, height: ht, backgroundColor: COVER_DEEP, borderRadius: 12 }} />
              <View style={{ position: 'absolute', left: 1, top: 2.5, width: w - 2, height: ht - 3, backgroundColor: PAPER_DEEP, borderTopRightRadius: 6, borderBottomRightRadius: 6 }} />
              <GestureDetector gesture={gesture}>
                <View style={{ width: w, height: ht }}>
                  {pages.map((p, i) =>
                    Math.abs(i - page) <= 2 ? (
                      <Leaf key={i} i={i} pos={pos} w={w} ht={ht} back={p.back} radius={p.radius}>
                        {p.el}
                      </Leaf>
                    ) : null,
                  )}
                </View>
              </GestureDetector>
            </Reanimated.View>
          </View>

          <View style={{ flexDirection: 'row', gap: 6, marginBottom: 14 }}>
            {pages.map((_, i) => (
              <Pressable key={i} onPress={() => go(i)} hitSlop={6} accessibilityRole="button" accessibilityLabel={`${i + 1}`}>
                <View style={{ width: i === page ? 18 : 6, height: 6, borderRadius: 3, backgroundColor: i === page ? GOLD : 'rgba(255,255,255,0.3)' }} />
              </Pressable>
            ))}
          </View>
          {note && (
            <Txt size={13.5} weight={600} color="rgba(255,255,255,0.85)" align="center" style={{ marginBottom: 10, paddingHorizontal: 24 }}>
              {note}
            </Txt>
          )}
          <Pressable onPress={download} disabled={busy} accessibilityRole="button" accessibilityLabel={t('পাসপোর্ট ডাউনলোড')}>
            {({ pressed }) => (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 22, height: 48, borderRadius: 24, backgroundColor: GOLD, opacity: busy ? 0.6 : pressed ? 0.85 : 1 }}>
                <Download size={18} color={COVER_DEEP} strokeWidth={2.5} />
                <Txt size={15} weight={800} color={COVER_DEEP}>
                  {busy ? t('সেভ হচ্ছে…') : lang === 'bn' ? 'ছবি হিসেবে সেভ করুন' : 'Save as image'}
                </Txt>
              </View>
            )}
          </Pressable>
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

/** The lower page of the saved picture: every stamp, scattered at random. */
function StampStrip({ entries, w, seed }: { entries: PassportEntry[]; w: number; seed: number }) {
  const { t } = useT();
  const u = w / 340;
  const H = Math.round(w * 0.7);
  const shown = entries.slice(0, 9);
  const spots = scatter(shown.length, w - 80 * u, H - 64 * u, seed ^ 0x51ed, 56 * u);
  return (
    <View style={{ width: w, height: H, backgroundColor: PAPER, overflow: 'hidden' }}>
      <Guilloche w={w} h={H} cx={w * 0.5} cy={H * 0.5} />
      <KanthaEdge w={w} y={H - 14 * u} />
      {shown.map((e, i) => {
        const s = 0.66 * u;
        const [sw, sh] = stampLook(e).size;
        return (
          <View key={e.id + e.date} style={{ position: 'absolute', left: spots[i].x + 40 * u - (sw * s) / 2, top: spots[i].y + 30 * u - (sh * s) / 2, transform: [{ rotate: `${spots[i].rot}deg` }] }}>
            <Stamp e={e} u={s} />
          </View>
        );
      })}
      {shown.length === 0 && (
        <View style={{ ...abs, alignItems: 'center', justifyContent: 'center' }}>
          <Txt size={11 * u} weight={700} color={INK_SOFT}>
            {t('প্রথম চেক-ইনে এখানে সিল পড়বে')}
          </Txt>
        </View>
      )}
    </View>
  );
}
