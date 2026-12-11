// i18n-check: bilingual-inline (Bangla and English are written side by side here; not passed through t())
import { formatNumber, toBanglaDigits, type Lang } from '@/i18n';

export const BN_MONTHS = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
export const EN_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const BN_MON = ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রি', 'মে', 'জুন', 'জুলা', 'আগ', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'];
const EN_MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const monthName = (m: number, lang: Lang) => (lang === 'bn' ? BN_MONTHS[m] : EN_MONTHS[m]);

/** "১২ ডিসে" / "12 Dec" from YYYY-MM-DD (local date, no timezone shift). */
export function shortDate(iso: string, lang: Lang) {
  const d = new Date(`${iso}T00:00:00`);
  return lang === 'bn' ? `${toBanglaDigits(String(d.getDate()))} ${BN_MON[d.getMonth()]}` : `${d.getDate()} ${EN_MON[d.getMonth()]}`;
}

export function dateRange(start: string | null, end: string | null, lang: Lang) {
  if (!start) return '';
  return end && end !== start ? `${shortDate(start, lang)} – ${shortDate(end, lang)}` : shortDate(start, lang);
}

/** Whole days from today until a YYYY-MM-DD date (negative if past). */
export function daysUntil(iso: string, now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((new Date(`${iso}T00:00:00`).getTime() - today.getTime()) / 86_400_000);
}

/** "সকাল ৬:০০" / "6:00 AM" from HH:MM. */
export function formatTime(hhmm: string | undefined, lang: 'bn' | 'en') {
  if (!hhmm) return '';
  const [h, m] = hhmm.split(':').map(Number);
  if (lang === 'en') return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
  const part = h < 5 ? 'রাত' : h < 12 ? 'সকাল' : h < 16 ? 'দুপুর' : h < 18 ? 'বিকেল' : 'সন্ধ্যা';
  return `${part} ${toBanglaDigits(`${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')}`)}`;
}

/** "৮০০ মি" / "1.2 km", rounded the way people say it. */
export const distLabel = (m: number, lang: Lang) =>
  m >= 1000
    ? lang === 'bn'
      ? `${formatNumber(Math.round(m / 100) / 10, lang)} কিমি`
      : `${Math.round(m / 100) / 10} km`
    : lang === 'bn'
      ? `${formatNumber(Math.round(m / 50) * 50, lang)} মি`
      : `${Math.round(m / 50) * 50} m`;

/** "বিকেল ৪:৩০" / "4:30 PM" from an ISO timestamp, in local time. */
export function clock(iso: string, lang: Lang) {
  const d = new Date(iso);
  const h = d.getHours();
  const mm = String(d.getMinutes()).padStart(2, '0');
  if (lang === 'en') return `${h % 12 || 12}:${mm} ${h < 12 ? 'AM' : 'PM'}`;
  const part = h < 5 ? 'রাত' : h < 12 ? 'সকাল' : h < 15 ? 'দুপুর' : h < 18 ? 'বিকেল' : h < 20 ? 'সন্ধ্যা' : 'রাত';
  return `${part} ${toBanglaDigits(String(h % 12 || 12))}:${toBanglaDigits(mm)}`;
}
