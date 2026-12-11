// i18n-check: bilingual-inline
/**
 * Destination search shared by Home and Explore. Matches every word of the
 * query (Bangla or English) against names, region, description and category
 * words, and ranks name matches first. Bangla text is NFC-normalised so the
 * two ways of typing letters like য় compare equal.
 */
import type { Destination } from './destinations';

const CATEGORY_WORDS: Record<string, string[]> = {
  hills: ['পাহাড়', 'পর্বত', 'টিলা', 'hill', 'hills', 'mountain', 'peak', 'trek'],
  sea: ['সমুদ্র', 'সৈকত', 'বিচ', 'sea', 'beach', 'coast', 'ocean'],
  nature: ['প্রকৃতি', 'বন', 'জঙ্গল', 'উদ্যান', 'ঝর্ণা', 'ঝরনা', 'হাওর', 'হ্রদ', 'লেক', 'nature', 'forest', 'jungle', 'park', 'waterfall', 'falls', 'lake', 'wildlife', 'haor', 'wetland'],
  history: [
    'ইতিহাস',
    'ঐতিহাসিক',
    'মসজিদ',
    'মন্দির',
    'জাদুঘর',
    'প্রাসাদ',
    'দুর্গ',
    'বিহার',
    'জমিদার',
    'history',
    'heritage',
    'mosque',
    'temple',
    'museum',
    'palace',
    'fort',
    'monastery',
    'ruins',
    'archaeology',
  ],
  tea: ['চা', 'চা-বাগান', 'বাগান', 'tea', 'garden', 'estate'],
  islands: ['দ্বীপ', 'চর', 'island', 'islands'],
};

export const norm = (s: string) =>
  s
    .normalize('NFC')
    .toLowerCase()
    .replace(/[’'`.,]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

function haystack(d: Destination) {
  const names = norm([d.name.bn, d.name.en].join(' '));
  const rest = norm([d.region?.bn, d.region?.en, d.short.bn, d.short.en].filter(Boolean).join(' '));
  const cats = norm(d.categories.flatMap((c) => CATEGORY_WORDS[c] ?? []).join(' '));
  return { names, rest, cats };
}

const cache = new WeakMap<Destination, ReturnType<typeof haystack>>();

/** Destinations matching `query`, best first; null when the query is empty. */
export function searchDestinations(items: Destination[], query: string): Destination[] | null {
  const words = norm(query).split(' ').filter(Boolean);
  if (!words.length) return null;
  const scored: { d: Destination; score: number }[] = [];
  for (const d of items) {
    let h = cache.get(d);
    if (!h) cache.set(d, (h = haystack(d)));
    let score = 0;
    let ok = true;
    for (const w of words) {
      if (h.names.startsWith(w) || h.names.includes(` ${w}`)) score += 3;
      else if (h.names.includes(w)) score += 2;
      else if (h.rest.includes(w)) score += 1;
      else if (h.cats.includes(w)) score += 0.5;
      else {
        ok = false;
        break;
      }
    }
    if (ok) scored.push({ d, score });
  }
  return scored.sort((a, b) => b.score - a.score).map((x) => x.d);
}
