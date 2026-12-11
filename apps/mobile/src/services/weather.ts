// i18n-check: bilingual-inline
/**
 * 3-day forecast from Open-Meteo (free, no key; data CC BY 4.0, credited in the UI).
 * Times are Bangladesh local.
 */
import { useQuery } from '@tanstack/react-query';

import type { Lang } from '@/i18n';

export type DayForecast = {
  date: string;
  code: number;
  max: number;
  min: number;
  rain: number | null;
};

async function fetchForecast(lat: number, lng: number): Promise<DayForecast[]> {
  const q = new URLSearchParams({
    latitude: lat.toFixed(4),
    longitude: lng.toFixed(4),
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
    timezone: 'Asia/Dhaka',
    forecast_days: '3',
  });
  const r = await fetch(`https://api.open-meteo.com/v1/forecast?${q}`);
  if (!r.ok) throw new Error(`weather ${r.status}`);
  const j = await r.json();
  const d = j.daily;
  return (d.time as string[]).map((date, i) => ({
    date,
    code: d.weather_code[i],
    max: Math.round(d.temperature_2m_max[i]),
    min: Math.round(d.temperature_2m_min[i]),
    rain: d.precipitation_probability_max?.[i] ?? null,
  }));
}

export function useForecast(lat: number | undefined, lng: number | undefined) {
  return useQuery({
    queryKey: ['forecast', lat?.toFixed(2), lng?.toFixed(2)],
    queryFn: () => fetchForecast(lat!, lng!),
    enabled: lat != null && lng != null,
    staleTime: 30 * 60_000,
    retry: 1,
  });
}

export type Sky = 'sun' | 'cloud' | 'fog' | 'rain' | 'storm';

/** WMO weather code → a simple sky kind. */
export function skyOf(code: number): Sky {
  if (code <= 1) return 'sun';
  if (code <= 3) return 'cloud';
  if (code === 45 || code === 48) return 'fog';
  if (code >= 95) return 'storm';
  return 'rain';
}

const SKY: Record<Sky, { bn: string; en: string }> = {
  sun: { bn: 'রোদ', en: 'Sunny' },
  cloud: { bn: 'মেঘলা', en: 'Cloudy' },
  fog: { bn: 'কুয়াশা', en: 'Fog' },
  rain: { bn: 'বৃষ্টি', en: 'Rain' },
  storm: { bn: 'ঝড়', en: 'Storm' },
};
export const skyLabel = (code: number, lang: Lang) => SKY[skyOf(code)][lang];

/** "আজ" / "কাল" / weekday. */
export function dayLabel(date: string, i: number, lang: Lang) {
  if (i === 0) return lang === 'bn' ? 'আজ' : 'Today';
  if (i === 1) return lang === 'bn' ? 'আগামীকাল' : 'Tomorrow';
  const wd = new Date(`${date}T06:00:00Z`).getUTCDay();
  return (lang === 'bn' ? WEEK_BN : WEEK_EN)[wd];
}
const WEEK_BN = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];
const WEEK_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
