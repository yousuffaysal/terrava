/**
 * Builds the data the passport book shows (window.__PASSPORT in passport-web/)
 * from the traveller's profile, check-ins and badges. Stamps fill the slots the
 * design placed on each page, oldest first, so every passport reads like a
 * real one filling up over time.
 *
 * Kept free of app imports so it can also run under plain Node for previews.
 * The passport prints Bangla and English side by side, like a real one.
 * i18n-check: bilingual-inline
 */

export type PassportVisit = {
  id: string;
  date: string; // ISO day
  verified: boolean;
  name: { bn: string; en: string };
  categories: string[];
  lat: number;
  lng: number;
  country: string | null; // ISO code, null = Bangladesh
  district: { bn: string; en: string } | null;
};

export type PassportBadge = { key: string; earned: boolean; label: { bn: string; en: string } };

export type PassportInput = {
  userId: string;
  displayName: string;
  username: string | null;
  photo: string;
  homeArea: string | null;
  createdAt: string;
  travelStyleBn: string | null;
  visits: PassportVisit[];
  districts: number;
  divisions: number;
  streak: number;
  badges: PassportBadge[];
};

const BN_DIGITS = '০১২৩৪৫৬৭৮৯';
const bn = (v: string | number) => String(v).replace(/\d/g, (d) => BN_DIGITS[+d]);
const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const day = (iso: string) => new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
const enDate = (iso: string) => {
  const d = day(iso);
  return `${String(d.getDate()).padStart(2, '0')} ${MON[d.getMonth()]} ${d.getFullYear()}`;
};
const shortDate = (iso: string) => enDate(iso).replace(/(\d{2})(\d{2})$/, '$2');
const bnDots = (iso: string) => {
  const d = day(iso);
  return bn(`${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`);
};
const yymmdd = (iso: string) => {
  const d = day(iso);
  return `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
};

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
export const passportNo = (id: string) => `TV${String(hash(id) % 10000000).padStart(7, '0')}`;

/** Same projection as BD_MAP / bd-map.json (800 × 1105.4). */
const project = (lat: number, lng: number): [number, number] => [
  +(163.28997 * lng + 0.18823 * lat - 14357.75804).toFixed(1),
  +(-0.19643 * lng - 177.64906 * lat + 4769.09858).toFixed(1),
];

const CAT: Record<string, { bn: string; en: string; ic: string; note: string }> = {
  hills: { bn: 'পাহাড়', en: 'HILLS', ic: 'mtn', note: 'মেঘ ছুঁয়ে এলাম!' },
  sea: { bn: 'সমুদ্র', en: 'SEA', ic: 'wave', note: 'ঢেউয়ের সাথে একদিন!' },
  nature: { bn: 'বন', en: 'FOREST', ic: 'tree', note: 'সবুজে হারিয়ে গেলাম' },
  forest: { bn: 'বন', en: 'FOREST', ic: 'tree', note: 'সবুজে হারিয়ে গেলাম' },
  history: { bn: 'ঐতিহ্য', en: 'HERITAGE', ic: 'ruin', note: 'ইতিহাস ছুঁয়ে এলাম' },
  heritage: { bn: 'ঐতিহ্য', en: 'HERITAGE', ic: 'ruin', note: 'ইতিহাস ছুঁয়ে এলাম' },
  tea: { bn: 'চা-বাগান', en: 'TEA', ic: 'tea', note: 'চায়ের দেশে এক বিকেল' },
  islands: { bn: 'দ্বীপ', en: 'ISLANDS', ic: 'fish', note: 'নীল জলের দ্বীপে!' },
  rivers: { bn: 'নদী', en: 'RIVERS', ic: 'haor', note: 'স্বচ্ছ জল, ঠান্ডা পাথর' },
  haor: { bn: 'হাওর', en: 'HAOR', ic: 'haor', note: 'জলের রাজ্যে একদিন' },
  waterfall: { bn: 'ঝর্ণা', en: 'WATERFALLS', ic: 'stone', note: 'স্বচ্ছ জল, ঠান্ডা পাথর' },
  food: { bn: 'খাবার', en: 'FOOD', ic: 'house', note: 'পেট ভরে খেলাম!' },
  city: { bn: 'শহর', en: 'CITY', ic: 'house', note: 'শহরের গল্প' },
};
const catOf = (v: PassportVisit) => v.categories.map((c) => CAT[c]).find(Boolean) ?? { bn: 'ভ্রমণ', en: 'TRAVEL', ic: 'flag', note: 'আবার যাব!' };

const BADGE_IC: Record<string, string> = { hills: 'mtn', sea: 'wave', history: 'ruin', islands: 'fish', tea: 'tea' };

/** Drop words from the end until a stamp line fits; parenthetical parts go first. */
function fit(name: string, max: number) {
  let s = name.replace(/\s*\([^)]*\)/g, '').trim();
  const words = s.split(/\s+/);
  while (s.length > max && words.length > 1) {
    words.pop();
    s = words.join(' ');
  }
  return s;
}
const upper = (s: string, max: number) => fit(s, max).toUpperCase();
/** A short label, or nothing when it would run into the stamp's other lines. */
const within = (s: string, max: number) => (s.length <= max ? s : '');

type Slot = { type: string; x: number; y: number; r: number; c: string; f: string; ink?: number; ghost?: boolean; mk?: string };

// Slots exactly where the design placed its stamps (440 × 624 page units).
const S1: Slot[] = [
  { type: 'dist', x: 40, y: 82, r: -9, c: '#5B3FA0', f: 'tpInkA' },
  { type: 'rect', x: 192, y: 300, r: 8, c: '#1F7A4D', f: 'tpInkB', mk: 'linear-gradient(200deg,#000 50%,rgba(0,0,0,.3) 100%)' },
  { type: 'oval', x: 30, y: 420, r: -15, c: '#1E4FA8', f: 'tpInkC', ghost: true, ink: 0.9 },
];
const S1_EXIT: Slot = { type: 'exit', x: 196, y: 214, r: 5, c: '#6B4FB0', f: 'tpInkC', ink: 0.8, mk: 'linear-gradient(80deg,rgba(0,0,0,.4) 0%,#000 45%)' };
const S2: Slot[] = [
  { type: 'dist', x: 214, y: 68, r: 11, c: '#0F5E3A', f: 'tpInkA' },
  { type: 'tri', x: 24, y: 112, r: -7, c: '#B3261E', f: 'tpInkB', mk: 'linear-gradient(160deg,#000 55%,rgba(0,0,0,.4) 100%)' },
  { type: 'rect', x: 18, y: 318, r: -4, c: '#7A4A1E', f: 'tpInkC' },
  { type: 'postal', x: 226, y: 366, r: 8, c: '#1C1C22', f: 'tpInkB' },
  { type: 'pill', x: 40, y: 506, r: -3, c: '#3A2A20', f: 'tpInkA', ink: 0.85 },
];
const S3: Slot[] = [
  { type: 'oval', x: 210, y: 78, r: -11, c: '#7A4A1E', f: 'tpInkB', ink: 0.82, mk: 'linear-gradient(30deg,#000 40%,rgba(0,0,0,.35) 100%)' },
  { type: 'circle', x: 44, y: 182, r: 5, c: '#0F7C86', f: 'tpInkA' },
  { type: 'rect', x: 198, y: 300, r: -4, c: '#A3246E', f: 'tpInkC', ghost: true },
  { type: 'dist', x: 40, y: 392, r: 13, c: '#2A4D9B', f: 'tpInkB', mk: 'linear-gradient(250deg,#000 55%,rgba(0,0,0,.35) 100%)' },
];
const POSTAL_BG = ['#E8763A', '#3A8FB7', '#C84B6C', '#4E9A5B', '#8C5BC2'];

function stamp(slot: Slot, v: PassportVisit, key: string, pts: Record<string, [number, number]>) {
  const cat = catOf(v);
  const districtBn = v.district?.bn ?? 'বাংলাদেশ';
  const districtEn = (v.district?.en ?? 'Bangladesh').toUpperCase();
  const base = { type: slot.type, x: slot.x, y: slot.y, r: slot.r, c: slot.c, f: slot.f, ink: slot.ink, ghost: slot.ghost, mk: slot.mk, ic: cat.ic };
  switch (slot.type) {
    case 'dist':
      pts[key] = project(v.lat, v.lng);
      return { ...base, dk: key, bn: fit(v.name.bn, 16), en: `${upper(v.name.en, 16)} · ENTRY`, sub: `${districtBn} · ${bnDots(v.date)}` };
    case 'rect':
      return { ...base, bn: fit(v.name.bn, 10), en: `${upper(v.name.en, 12)} · ${cat.en}`, sub: districtBn, date: enDate(v.date) };
    case 'oval':
      return { ...base, bn: fit(v.name.bn, 12), en: upper(v.name.en, 18), sub: districtBn, date: enDate(v.date) };
    case 'tri':
      return { ...base, bn: fit(v.name.bn, 11), en: within(districtEn, 8), date: enDate(v.date) };
    case 'postal':
      return { ...base, bn: fit(v.name.bn, 10), en: within(upper(v.name.en, 9), 9), date: shortDate(v.date), bg: POSTAL_BG[hash(v.id) % POSTAL_BG.length] };
    case 'pill':
      return { ...base, bn: fit(v.name.bn, 12), en: within(districtEn, 7), date: enDate(v.date) };
    case 'circle':
      return { ...base, bn: fit(v.name.bn, 9), en: upper(v.name.en, 16), sub: districtBn, date: enDate(v.date) };
    case 'exit':
      return { ...base, en: upper(v.name.en, 12), date: enDate(v.date) };
    default:
      return { ...base, bn: v.name.bn, en: upper(v.name.en, 16), date: enDate(v.date) };
  }
}

/** Two words for the page's kicker line, from the kinds of places stamped on it. */
function kicker(vs: PassportVisit[]) {
  const counts = new Map<string, number>();
  for (const v of vs) {
    const c = catOf(v).en;
    if (c !== 'TRAVEL') counts.set(c, (counts.get(c) ?? 0) + 1);
  }
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k]) => k);
  return top.length ? `JOURNEY STAMPS · ${top.join(' & ')}` : 'JOURNEY STAMPS';
}

function latinParts(input: PassportInput) {
  const latin = /[A-Za-z]/.test(input.displayName) ? input.displayName : (input.username ?? '');
  const words = latin.normalize('NFD').replace(/[^A-Za-z ]/g, ' ').trim().toUpperCase().split(/\s+/).filter(Boolean);
  if (!words.length) return { surname: 'TRAVELLER', givenName: '', latin: '' };
  if (words.length === 1) return { surname: words[0], givenName: '', latin };
  return { surname: words[words.length - 1], givenName: words.slice(0, -1).join(' '), latin };
}

export function buildPassportData(input: PassportInput) {
  const visits = [...input.visits].sort((a, b) => a.date.localeCompare(b.date));
  const home = visits.filter((v) => !v.country || v.country === 'BD');
  const abroad = visits.filter((v) => v.country && v.country !== 'BD');
  const pts: Record<string, [number, number]> = {};

  // Bangladesh pages hold 12 places (the most recent ones if there are more).
  const cap = S1.length + S2.length + S3.length;
  const shown = home.slice(-cap);
  const p1 = shown.slice(0, S1.length);
  const p2 = shown.slice(S1.length, S1.length + S2.length);
  const p3 = shown.slice(S1.length + S2.length);
  const s1 = p1.flatMap((v, i) => {
    const one = stamp(S1[i], v, `s1-${i}`, pts);
    return i === 0 ? [one, stamp(S1_EXIT, v, 's1-exit', pts)] : [one];
  });
  const s2 = p2.map((v, i) => stamp(S2[i], v, `s2-${i}`, pts));
  const s3 = p3.map((v, i) => stamp(S3[i], v, `s3-${i}`, pts));

  const s4 = abroad.slice(-2).flatMap((v, i): Record<string, unknown>[] => {
    const country = (v.district?.en ?? v.name.en).toUpperCase();
    return i === 0
      ? [
          { type: 'arrival', x: 30, y: 96, r: -6, c: '#B0263A', f: 'tpInkA', en: `${country} · ARRIVAL`, date: enDate(v.date), sub: upper(v.name.en, 26), no: `№ ${String(hash(v.id) % 100000).padStart(5, '0')}`, ic: 'plane' },
          { type: 'exit', x: 200, y: 214, r: -10, c: '#B0263A', f: 'tpInkB', en: upper(v.name.en, 12), date: enDate(v.date), ink: 0.85 },
        ]
      : [{ type: 'circle', x: 224, y: 270, r: 9, c: '#C2551B', f: 'tpInkC', bn: fit(v.name.bn, 9), en: upper(`${country} · ${v.name.en}`, 18), sub: 'বিদেশ ভ্রমণ', date: enDate(v.date), ic: 'dzong', ghost: true }];
  });

  const earned = input.badges.filter((b) => b.earned);
  const medal = earned[0];
  // Short badge names fit the round stamp; longer ones get the wide oval.
  const endorse = earned.slice(1, 3).map((b, i) => {
    const round = i === 0 && b.label.bn.length <= 8;
    const at = i === 0 ? { x: round ? 214 : 222, y: 228, r: -11, c: '#1E4FA8', f: 'tpInkB', ink: 0.92 } : { x: 20, y: 262, r: 6, c: '#5B3FA0', f: 'tpInkC', mk: 'linear-gradient(100deg,#000 55%,rgba(0,0,0,.35) 100%)' };
    return { ...at, type: round ? 'circle' : 'oval', bn: b.label.bn, en: b.label.en.toUpperCase(), sub: 'অর্জন · TERRAVA ব্যাজ', date: '', ic: BADGE_IC[b.key] ?? 'flag' };
  });

  const verifiedVisits = visits.filter((v) => v.verified);
  const year = new Date().getFullYear();
  const months = Array.from({ length: 12 }, (_, m) => visits.some((v) => day(v.date).getFullYear() === year && day(v.date).getMonth() === m));

  const catCount = new Map<string, number>();
  for (const v of visits) {
    const c = catOf(v);
    if (c.en !== 'TRAVEL') catCount.set(c.bn, (catCount.get(c.bn) ?? 0) + 1);
  }
  const style = [...catCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k).join(' · ') || input.travelStyleBn || 'নতুন পথিক';

  const names = latinParts(input);
  const first = visits[0]?.date ?? input.createdAt;
  const data = {
    view: 'book',
    no: passportNo(input.userId),
    dob: yymmdd(input.createdAt),
    photo: input.photo,
    verified: verifiedVisits.length > 0,
    vdate: verifiedVisits[0] ? enDate(verifiedVisits[0].date) : '',
    surname: names.surname,
    givenName: names.givenName,
    nameBn: input.displayName,
    signature: names.latin || input.displayName,
    home: (input.homeArea?.trim() || 'Bangladesh').toUpperCase(),
    since: enDate(first),
    issue: enDate(input.createdAt),
    style,
    districts: input.districts,
    dcount: `${bn(input.districts)} / ৬৪`,
    divN: bn(input.divisions),
    medal: medal ? { bn: medal.label.bn, en: medal.label.en.toUpperCase(), ic: BADGE_IC[medal.key] ?? 'flag' } : { bn: 'নতুন পথিক', en: 'NEW TRAVELLER', ic: 'flag' },
    obsBn: `বাহক ${bn(input.badges.length)}টির মধ্যে ${bn(earned.length)}টি অর্জন সম্পন্ন করেছেন।`,
    obsEn: `HOLDER HAS EARNED ${earned.length} OF ${input.badges.length} TERRAVA BADGES.`,
    officer: 'T.V.',
    streakBn: input.streak > 0 ? `টানা ${bn(input.streak)} মাস ভ্রমণ` : 'মাসিক ভ্রমণ',
    streakEn: `MONTHLY STREAK · ${year}`,
    months,
    sub1: kicker(p1),
    sub2: kicker(p2),
    sub3: kicker(p3),
    note1: p1[0] ? catOf(p1[0]).note : '',
    note3: p3.length >= 4 ? catOf(p3[3]).note : '',
    stamps: { endorse, s1, s2, s3, s4 },
    pts,
    ver: '',
  };
  data.ver = String(hash(JSON.stringify(data)));
  return data;
}

export type PassportData = ReturnType<typeof buildPassportData>;
