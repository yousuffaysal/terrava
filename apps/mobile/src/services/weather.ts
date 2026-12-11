// i18n-check: bilingual-inline
/**
 * Live weather from Open-Meteo (free, no key; data CC BY 4.0, credited in the UI):
 * current conditions, the next 24 hours, 7 days, air quality and (on the coast)
 * wave height. Times are Bangladesh local. Each source is its own query, so one
 * failing never blanks the others.
 */
import { useQuery } from '@tanstack/react-query';

import type { Lang } from '@/i18n';

export type DayForecast = {
  date: string;
  code: number;
  max: number;
  min: number;
  rain: number | null;
  /** Rain total for the day, mm. */
  rainMm: number | null;
  sunrise: string | null;
  sunset: string | null;
  uvMax: number | null;
  gustMax: number | null;
};

export type HourForecast = { time: string; temp: number; code: number; rain: number | null; isDay: boolean };

export type CurrentWeather = {
  time: string;
  temp: number;
  feels: number;
  humidity: number;
  wind: number;
  gusts: number;
  code: number;
  isDay: boolean;
  precip: number;
  uv: number | null;
  /** Metres. */
  visibility: number | null;
};

export type LiveWeather = { current: CurrentWeather; hourly: HourForecast[]; daily: DayForecast[]; fetchedAt: number };

const round = (v: number | null | undefined) => (v == null ? null : Math.round(v));
const coordKey = (lat?: number, lng?: number) => [lat?.toFixed(2), lng?.toFixed(2)];

async function getJson(url: string) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${new URL(url).host} ${r.status}`);
  return r.json();
}

async function fetchLive(lat: number, lng: number): Promise<LiveWeather> {
  const q = new URLSearchParams({
    latitude: lat.toFixed(4),
    longitude: lng.toFixed(4),
    current: 'temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,wind_gusts_10m,weather_code,is_day,precipitation,uv_index,visibility',
    hourly: 'temperature_2m,precipitation_probability,weather_code,is_day',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,sunrise,sunset,uv_index_max,wind_gusts_10m_max',
    timezone: 'Asia/Dhaka',
    forecast_days: '7',
    forecast_hours: '24',
  });
  const j = await getJson(`https://api.open-meteo.com/v1/forecast?${q}`);
  const c = j.current;
  const h = j.hourly;
  const d = j.daily;
  return {
    current: {
      time: c.time,
      temp: Math.round(c.temperature_2m),
      feels: Math.round(c.apparent_temperature),
      humidity: Math.round(c.relative_humidity_2m),
      wind: Math.round(c.wind_speed_10m),
      gusts: Math.round(c.wind_gusts_10m),
      code: c.weather_code,
      isDay: c.is_day === 1,
      precip: c.precipitation ?? 0,
      uv: c.uv_index ?? null,
      visibility: c.visibility ?? null,
    },
    hourly: (h.time as string[]).map((time, i) => ({
      time,
      temp: Math.round(h.temperature_2m[i]),
      code: h.weather_code[i],
      rain: h.precipitation_probability?.[i] ?? null,
      isDay: h.is_day?.[i] !== 0,
    })),
    daily: (d.time as string[]).map((date, i) => ({
      date,
      code: d.weather_code[i],
      max: Math.round(d.temperature_2m_max[i]),
      min: Math.round(d.temperature_2m_min[i]),
      rain: d.precipitation_probability_max?.[i] ?? null,
      rainMm: d.precipitation_sum?.[i] ?? null,
      sunrise: d.sunrise?.[i] ?? null,
      sunset: d.sunset?.[i] ?? null,
      uvMax: d.uv_index_max?.[i] ?? null,
      gustMax: round(d.wind_gusts_10m_max?.[i]),
    })),
    fetchedAt: Date.now(),
  };
}

/** Current + 24 h + 7 days for a place. Refreshes every 10 minutes while on screen. */
export function useLiveWeather(lat: number | undefined, lng: number | undefined) {
  return useQuery({
    queryKey: ['weather', ...coordKey(lat, lng)],
    queryFn: () => fetchLive(lat!, lng!),
    enabled: lat != null && lng != null,
    staleTime: 10 * 60_000,
    refetchInterval: 10 * 60_000,
    retry: 1,
  });
}

/** 3-day forecast (kept for existing screens; shares the live-weather request). */
export function useForecast(lat: number | undefined, lng: number | undefined) {
  const q = useLiveWeather(lat, lng);
  return { ...q, data: q.data?.daily.slice(0, 3) };
}

export type AirQuality = { aqi: number | null; pm25: number | null; time: string; fetchedAt: number };

export function useAirQuality(lat: number | undefined, lng: number | undefined) {
  return useQuery({
    queryKey: ['air', ...coordKey(lat, lng)],
    enabled: lat != null && lng != null,
    staleTime: 10 * 60_000,
    refetchInterval: 10 * 60_000,
    retry: 1,
    queryFn: async (): Promise<AirQuality> => {
      const q = new URLSearchParams({ latitude: lat!.toFixed(4), longitude: lng!.toFixed(4), current: 'us_aqi,pm2_5', timezone: 'Asia/Dhaka' });
      const j = await getJson(`https://air-quality-api.open-meteo.com/v1/air-quality?${q}`);
      return { aqi: round(j.current?.us_aqi), pm25: round(j.current?.pm2_5), time: j.current?.time, fetchedAt: Date.now() };
    },
  });
}

/** Wave height in metres; null inland (the marine model has no value there). */
export function useMarine(lat: number | undefined, lng: number | undefined) {
  return useQuery({
    queryKey: ['marine', ...coordKey(lat, lng)],
    enabled: lat != null && lng != null,
    staleTime: 30 * 60_000,
    retry: 1,
    queryFn: async (): Promise<number | null> => {
      const q = new URLSearchParams({ latitude: lat!.toFixed(4), longitude: lng!.toFixed(4), current: 'wave_height', timezone: 'Asia/Dhaka' });
      const j = await getJson(`https://marine-api.open-meteo.com/v1/marine?${q}`);
      return j.current?.wave_height ?? null;
    },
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
const NIGHT_CLEAR = { bn: 'পরিষ্কার আকাশ', en: 'Clear' };
const DRIZZLE = { bn: 'গুঁড়ি বৃষ্টি', en: 'Drizzle' };
/** Sky label; "clear" instead of "sunny" at night, drizzle told apart from rain. */
export const skyLabel = (code: number, lang: Lang, isDay = true) => {
  if (code <= 1 && !isDay) return NIGHT_CLEAR[lang];
  if (code >= 51 && code <= 57) return DRIZZLE[lang];
  return SKY[skyOf(code)][lang];
};

/** "আজ" / "কাল" / weekday. */
export function dayLabel(date: string, i: number, lang: Lang) {
  if (i === 0) return lang === 'bn' ? 'আজ' : 'Today';
  if (i === 1) return lang === 'bn' ? 'আগামীকাল' : 'Tomorrow';
  const wd = new Date(`${date}T06:00:00Z`).getUTCDay();
  return (lang === 'bn' ? WEEK_BN : WEEK_EN)[wd];
}
const WEEK_BN = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];
const WEEK_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** "06:42" from an Open-Meteo local ISO time ("2026-12-12T06:42"). */
export const clock = (iso: string | null | undefined) => (iso ? iso.slice(11, 16) : '');

/** US AQI band. */
export function aqiBand(aqi: number): { level: 'ok' | 'warn' | 'alert'; bn: string; en: string } {
  if (aqi <= 50) return { level: 'ok', bn: 'ভালো', en: 'Good' };
  if (aqi <= 100) return { level: 'ok', bn: 'মোটামুটি', en: 'Moderate' };
  if (aqi <= 150) return { level: 'warn', bn: 'সংবেদনশীলদের জন্য অস্বাস্থ্যকর', en: 'Unhealthy for sensitive groups' };
  if (aqi <= 200) return { level: 'warn', bn: 'অস্বাস্থ্যকর', en: 'Unhealthy' };
  if (aqi <= 300) return { level: 'alert', bn: 'খুব অস্বাস্থ্যকর', en: 'Very unhealthy' };
  return { level: 'alert', bn: 'বিপজ্জনক', en: 'Hazardous' };
}
