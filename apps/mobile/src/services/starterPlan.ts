// i18n-check: bilingual-inline (Bangla and English are written side by side here; not passed through t())
/**
 * Rules-based starter itinerary: the fallback when the ai-trip-plan Edge
 * Function is unavailable or the user's daily AI limit is reached. It only uses facts we hold for the destination (road, food,
 * permits) plus generic structure, and is saved with plan_source = 'draft' so
 * the UI labels it as a draft, never as AI output.
 */
import type { Lang } from '@/i18n';

import type { Destination } from './destinations';

export type PlanItem = {
  title: string;
  description?: string;
  item_date: string; // YYYY-MM-DD
  start_time?: string; // HH:MM
  kind: 'travel' | 'stay' | 'food' | 'activity' | 'sight' | 'rest';
};

const L = (lang: Lang, bn: string, en: string) => (lang === 'bn' ? bn : en);

export function addDays(isoDate: string, n: number) {
  const d = new Date(`${isoDate}T00:00:00`);
  d.setDate(d.getDate() + n);
  return toIsoDate(d);
}

export function toIsoDate(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function buildStarterPlan(opts: {
  destination: Destination;
  startDate: string;
  days: number;
  origin: string;
  lang: Lang;
  wishes?: string;
}): PlanItem[] {
  const { destination: d, startDate, days, origin, lang } = opts;
  const name = d.name[lang];
  const wantsSunrise = /sunrise|সূর্যোদয়|ভোর/i.test(opts.wishes ?? '');
  const items: PlanItem[] = [];

  for (let day = 0; day < days; day++) {
    const date = addDays(startDate, day);
    const first = day === 0;
    const last = day === days - 1;

    if (first) {
      items.push({
        item_date: date,
        start_time: '06:00',
        kind: 'travel',
        title: L(lang, `${origin} থেকে ${name} যাত্রা`, `Travel from ${origin} to ${name}`),
        description: d.roadInfo?.[lang],
      });
      items.push({
        item_date: date,
        start_time: '13:30',
        kind: 'stay',
        title: L(lang, 'চেক-ইন ও দুপুরের খাবার', 'Check in and lunch'),
        description: d.localFood ? L(lang, `চেষ্টা করুন: ${d.localFood.bn}`, `Try: ${d.localFood.en}`) : undefined,
      });
      items.push({
        item_date: date,
        start_time: '17:00',
        kind: 'sight',
        title: L(lang, 'সূর্যাস্ত দেখা', 'Watch the sunset'),
        description: L(lang, 'হালকা জ্যাকেট সাথে রাখুন', 'Bring a light jacket'),
      });
    } else {
      if (wantsSunrise || d.categories.includes('hills')) {
        items.push({
          item_date: date,
          start_time: '05:45',
          kind: 'sight',
          title: L(lang, 'সূর্যোদয় দেখা', 'Watch the sunrise'),
        });
      }
      items.push({
        item_date: date,
        start_time: '09:00',
        kind: 'activity',
        title: L(lang, `${name} ঘুরে দেখা`, `Explore ${name}`),
        description: d.short[lang],
      });
      if (!last) {
        items.push({
          item_date: date,
          start_time: '13:00',
          kind: 'food',
          title: L(lang, 'স্থানীয় খাবার', 'Local food'),
          description: d.localFood?.[lang],
        });
        items.push({
          item_date: date,
          start_time: '16:00',
          kind: 'rest',
          title: L(lang, 'বিশ্রাম ও অবসর', 'Rest and free time'),
        });
      }
    }

    if (last && days > 1) {
      items.push({
        item_date: date,
        start_time: '14:00',
        kind: 'travel',
        title: L(lang, `${origin} ফেরা`, `Return to ${origin}`),
        description: d.roadInfo?.[lang],
      });
    }
  }
  return items;
}

/** Default packing checklist from the destination's categories. */
export function buildPackingList(d: Destination, lang: Lang): string[] {
  const base: [string, string][] = [
    ['জাতীয় পরিচয়পত্রের কপি', 'Copy of national ID'],
    ['পাওয়ার ব্যাংক', 'Power bank'],
    ['প্রাথমিক চিকিৎসার ওষুধ', 'First-aid medicine'],
    ['পানির বোতল', 'Water bottle'],
    ['নগদ টাকা', 'Cash'],
    ['চার্জার', 'Charger'],
  ];
  const byCategory: Record<string, [string, string][]> = {
    hills: [['গরম জ্যাকেট', 'Warm jacket'], ['ট্রেকিং জুতা', 'Trekking shoes'], ['টর্চ', 'Torch']],
    sea: [['সানস্ক্রিন', 'Sunscreen'], ['স্যান্ডেল', 'Sandals'], ['সানগ্লাস', 'Sunglasses']],
    nature: [['মশারোধী ক্রিম', 'Insect repellent'], ['রেইনকোট', 'Raincoat']],
    islands: [['সানস্ক্রিন', 'Sunscreen'], ['শুকনো ব্যাগ', 'Dry bag']],
    tea: [['ছাতা', 'Umbrella']],
    history: [['আরামদায়ক জুতা', 'Comfortable shoes']],
  };
  const extra = d.categories.flatMap((c) => byCategory[c] ?? []);
  const all = [...base, ...extra];
  const seen = new Set<string>();
  return all
    .map(([bn, en]) => (lang === 'bn' ? bn : en))
    .filter((x) => (seen.has(x) ? false : (seen.add(x), true)));
}
