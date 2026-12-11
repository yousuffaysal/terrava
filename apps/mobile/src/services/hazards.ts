// i18n-check: bilingual-inline
/**
 * Natural-hazard feeds around a place, all free and keyless:
 *  - NASA EONET v3: open natural events (storms, floods, fires, landslides…).
 *  - GDACS (UN/EC): disaster alerts with a green / orange / red level.
 *  - USGS: earthquakes of magnitude 3+ in the last 7 days.
 *  - NASA GIBS: the latest MODIS true-colour satellite picture of the area.
 * Each feed is its own query; a failing feed is reported, never fatal.
 */
import { useQuery } from '@tanstack/react-query';

import type { Lang } from '@/i18n';
import { distanceKm } from '@/services/destinations';
import { aqiBand, type LiveWeather } from '@/services/weather';

export type HazardKind = 'storm' | 'flood' | 'fire' | 'landslide' | 'quake' | 'volcano' | 'drought' | 'other';
export type HazardLevel = 'info' | 'warn' | 'alert';
export type HazardSource = 'NASA EONET' | 'GDACS' | 'USGS';

export type Hazard = {
  id: string;
  kind: HazardKind;
  title: string;
  lat: number;
  lng: number;
  /** ISO time of the latest observation. */
  date: string;
  level: HazardLevel;
  source: HazardSource;
  url: string | null;
  /** Earthquake magnitude. */
  magnitude?: number;
};

export type NearHazard = Hazard & { km: number };

const DAY = 86_400_000;

async function getJson(url: string) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${new URL(url).host} ${r.status}`);
  return r.json();
}

// ── NASA EONET ────────────────────────────────────────────────

const EONET_KIND: Record<string, HazardKind> = {
  severeStorms: 'storm',
  floods: 'flood',
  wildfires: 'fire',
  landslides: 'landslide',
  earthquakes: 'quake',
  volcanoes: 'volcano',
  drought: 'drought',
};

/** Last point of an EONET geometry list (Point, or first vertex of a Polygon). */
function lastPoint(geometry: { type: string; date: string; coordinates: unknown }[] | undefined) {
  const g = geometry?.[geometry.length - 1];
  if (!g) return null;
  let c = g.coordinates as number[] | number[][][];
  if (g.type === 'Polygon') c = (c as number[][][])[0]?.[0] ?? [];
  const [lng, lat] = c as number[];
  return typeof lat === 'number' && typeof lng === 'number' ? { lat, lng, date: g.date } : null;
}

/** Open EONET events over South Asia and the Bay of Bengal (one shared request). */
export function useEonet() {
  return useQuery({
    queryKey: ['eonet'],
    staleTime: 10 * 60_000,
    refetchInterval: 10 * 60_000,
    retry: 1,
    queryFn: async () => {
      // bbox = min lon, max lat, max lon, min lat
      const j = await getJson('https://eonet.gsfc.nasa.gov/api/v3/events?status=open&days=30&bbox=75,35,105,0');
      const items: Hazard[] = [];
      for (const e of j.events ?? []) {
        const p = lastPoint(e.geometry);
        if (!p) continue;
        const cat = e.categories?.[0]?.id as string | undefined;
        const kind = (cat && EONET_KIND[cat]) || 'other';
        items.push({
          id: `eonet-${e.id}`,
          kind,
          title: e.title,
          lat: p.lat,
          lng: p.lng,
          date: p.date,
          level: kind === 'storm' || kind === 'flood' ? 'warn' : 'info',
          source: 'NASA EONET',
          url: e.sources?.[0]?.url ?? e.link ?? null,
        });
      }
      return { items, fetchedAt: Date.now() };
    },
  });
}

// ── GDACS ─────────────────────────────────────────────────────

const GDACS_KIND: Record<string, HazardKind> = { TC: 'storm', FL: 'flood', EQ: 'quake', VO: 'volcano', DR: 'drought', WF: 'fire' };
const ymd = (t: number) => new Date(t).toISOString().slice(0, 10);

/** Current GDACS alerts from the last three weeks (one shared request). */
export function useGdacs() {
  return useQuery({
    queryKey: ['gdacs'],
    staleTime: 10 * 60_000,
    refetchInterval: 10 * 60_000,
    retry: 1,
    queryFn: async () => {
      const now = Date.now();
      const q = `eventlist=TC;FL;EQ;VO;DR;WF&fromdate=${ymd(now - 21 * DAY)}&todate=${ymd(now + DAY)}&alertlevel=Green;Orange;Red`;
      const j = await getJson(`https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?${q}`);
      const items: Hazard[] = [];
      for (const f of j.features ?? []) {
        const p = f.properties ?? {};
        const [lng, lat] = f.geometry?.coordinates ?? [];
        if (typeof lat !== 'number' || typeof lng !== 'number') continue;
        const ended = p.todate && new Date(p.todate).getTime() < now - 3 * DAY;
        if (String(p.iscurrent) === 'false' && ended) continue;
        const lvl = String(p.alertlevel ?? '').toLowerCase();
        items.push({
          id: `gdacs-${p.eventtype}-${p.eventid}`,
          kind: GDACS_KIND[p.eventtype] ?? 'other',
          title: p.name || p.description || p.eventname || 'GDACS',
          lat,
          lng,
          date: p.todate || p.fromdate,
          level: lvl === 'red' ? 'alert' : lvl === 'orange' ? 'warn' : 'info',
          source: 'GDACS',
          url: p.url?.report ?? null,
        });
      }
      return { items, fetchedAt: Date.now() };
    },
  });
}

// ── USGS earthquakes ──────────────────────────────────────────

export function useQuakes(lat: number | undefined, lng: number | undefined, radiusKm = 500) {
  return useQuery({
    queryKey: ['quakes', lat?.toFixed(1), lng?.toFixed(1), radiusKm],
    enabled: lat != null && lng != null,
    staleTime: 10 * 60_000,
    refetchInterval: 10 * 60_000,
    retry: 1,
    queryFn: async () => {
      const q = new URLSearchParams({
        format: 'geojson',
        latitude: lat!.toFixed(3),
        longitude: lng!.toFixed(3),
        maxradiuskm: String(radiusKm),
        minmagnitude: '3',
        starttime: new Date(Date.now() - 7 * DAY).toISOString().slice(0, 19),
        orderby: 'time',
        limit: '20',
      });
      const j = await getJson(`https://earthquake.usgs.gov/fdsnws/event/1/query?${q}`);
      const items: Hazard[] = (j.features ?? []).map(
        (f: { id: string; properties: { mag: number; place: string; time: number; url: string }; geometry: { coordinates: number[] } }) => {
          const mag = Math.round(f.properties.mag * 10) / 10;
          return {
            id: `usgs-${f.id}`,
            kind: 'quake' as const,
            title: `M${mag} · ${f.properties.place}`,
            lat: f.geometry.coordinates[1],
            lng: f.geometry.coordinates[0],
            date: new Date(f.properties.time).toISOString(),
            level: mag >= 6 ? 'alert' : mag >= 5 ? 'warn' : 'info',
            source: 'USGS' as const,
            url: f.properties.url,
            magnitude: mag,
          };
        },
      );
      return { items, fetchedAt: Date.now() };
    },
  });
}

// ── Everything near one place ─────────────────────────────────

/** How far each kind of event still matters to a traveller. */
const REACH: Record<HazardKind, number> = { storm: 800, flood: 300, fire: 150, landslide: 150, quake: 500, volcano: 300, drought: 300, other: 200 };

export function useNearbyHazards(lat: number | undefined, lng: number | undefined) {
  const eonet = useEonet();
  const gdacs = useGdacs();
  const quakes = useQuakes(lat, lng);
  const here = lat != null && lng != null ? { lat, lng } : null;
  const all = [...(eonet.data?.items ?? []), ...(gdacs.data?.items ?? []), ...(quakes.data?.items ?? [])];
  const near: NearHazard[] = here
    ? all
        .map((h) => ({ ...h, km: distanceKm(here, h) }))
        .filter((h) => h.km <= REACH[h.kind])
        .sort((a, b) => rank(b) - rank(a) || a.km - b.km)
    : [];
  const fetched = [eonet.data?.fetchedAt, gdacs.data?.fetchedAt, quakes.data?.fetchedAt].filter((v): v is number => !!v);
  return {
    items: near,
    loading: eonet.isLoading || gdacs.isLoading || quakes.isLoading,
    /** Feeds that could not be reached right now. */
    failed: [eonet.isError && 'NASA EONET', gdacs.isError && 'GDACS', quakes.isError && 'USGS'].filter(Boolean) as HazardSource[],
    fetchedAt: fetched.length ? Math.max(...fetched) : null,
  };
}

const rank = (h: Hazard) => ({ alert: 2, warn: 1, info: 0 })[h.level];

const KIND_LABEL: Record<HazardKind, { bn: string; en: string }> = {
  storm: { bn: 'ঘূর্ণিঝড় / ঝড়', en: 'Storm / cyclone' },
  flood: { bn: 'বন্যা', en: 'Flood' },
  fire: { bn: 'দাবানল / আগুন', en: 'Wildfire' },
  landslide: { bn: 'ভূমিধস', en: 'Landslide' },
  quake: { bn: 'ভূমিকম্প', en: 'Earthquake' },
  volcano: { bn: 'আগ্নেয়গিরি', en: 'Volcano' },
  drought: { bn: 'খরা', en: 'Drought' },
  other: { bn: 'প্রাকৃতিক ঘটনা', en: 'Natural event' },
};
export const hazardKindLabel = (k: HazardKind, lang: Lang) => KIND_LABEL[k][lang];

// ── NASA satellite picture ────────────────────────────────────

const LAYER = 'MODIS_Terra_CorrectedReflectance_TrueColor';

function tileXY(lat: number, lng: number, z: number) {
  const n = 2 ** z;
  const x = Math.floor(((lng + 180) / 360) * n);
  const r = (lat * Math.PI) / 180;
  const y = Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n);
  return { x, y };
}

/**
 * Newest day with imagery over the place. GIBS publishes a day's pass a few
 * hours (sometimes days) later and answers 404 until then, so we step back.
 */
async function latestDate(lat: number, lng: number) {
  const { x, y } = tileXY(lat, lng, 7);
  for (let back = 0; back <= 12; back++) {
    const day = ymd(Date.now() - back * DAY);
    const r = await fetch(`https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/${LAYER}/default/${day}/GoogleMapsCompatible_Level9/7/${y}/${x}.jpg`, { method: 'GET' });
    // An empty tile is a few hundred bytes; a real pass is several KB.
    if (r.ok && Number(r.headers.get('content-length') ?? 5000) > 3000) return day;
  }
  return null;
}

export type SatelliteShot = { uri: string; date: string; fetchedAt: number };

/** True-colour picture ~130 km across, centred on the place. */
export function useSatellite(lat: number | undefined, lng: number | undefined) {
  return useQuery({
    queryKey: ['satellite', lat?.toFixed(1), lng?.toFixed(1)],
    enabled: lat != null && lng != null,
    staleTime: 3 * 60 * 60_000,
    retry: 1,
    queryFn: async (): Promise<SatelliteShot | null> => {
      const date = await latestDate(lat!, lng!);
      if (!date) return null;
      const d = 0.6;
      // EPSG:4326 BBOX order for WVS is minLat,minLon,maxLat,maxLon.
      const bbox = [lat! - d, lng! - d, lat! + d, lng! + d].map((v) => v.toFixed(3)).join(',');
      const uri = `https://wvs.earthdata.nasa.gov/api/v1/snapshot?REQUEST=GetSnapshot&LAYERS=${LAYER}&BBOX=${bbox}&CRS=EPSG:4326&TIME=${date}&FORMAT=image/jpeg&WIDTH=640&HEIGHT=640`;
      return { uri, date, fetchedAt: Date.now() };
    },
  });
}

// ── Safety assessment (S09) ───────────────────────────────────

export type TopicKey = 'weather' | 'wind' | 'rain' | 'air' | 'quake' | 'alerts';
export type TopicLevel = 'ok' | 'warn' | 'alert' | 'info';
type Text = { bn: string; en: string };
export type Topic = {
  key: TopicKey;
  title: Text;
  value: Text;
  level: TopicLevel;
  /** The real numbers behind the value, one per line. */
  details: Text[];
  /** What a traveller should do about it. */
  advice: Text;
  source: string;
  /** Events behind this topic (storms, floods, quakes…), nearest first. */
  events: NearHazard[];
};

const bnNum = (v: number) => String(v).replace(/[0-9]/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]);
const worst = (...l: TopicLevel[]): TopicLevel => (l.includes('alert') ? 'alert' : l.includes('warn') ? 'warn' : l.includes('ok') ? 'ok' : 'info');
const eventLevel = (h: NearHazard): TopicLevel => (h.level === 'info' ? 'warn' : h.level);
const NO_DATA: Text = { bn: 'তথ্য পাওয়া যাচ্ছে না', en: 'No data right now' };
const LOADING: Text = { bn: 'দেখা হচ্ছে…', en: 'Checking…' };
const RETRY: Text = { bn: 'নিচে টেনে আবার চেষ্টা করুন।', en: 'Pull down to try again.' };
const t2 = (bn: string, en: string): Text => ({ bn, en });

/**
 * Turns live feeds into the six safety topics. Thresholds follow the
 * Bangladesh Meteorological Department where it publishes them (heavy rain
 * 44–88 mm, very heavy 89+ mm a day) and the US AQI bands.
 */
export function assessSafety(input: {
  weather?: LiveWeather;
  weatherLoading: boolean;
  aqi?: number | null;
  pm25?: number | null;
  airLoading: boolean;
  hazards: NearHazard[];
  hazardsLoading: boolean;
}): Topic[] {
  const { weather: w, hazards } = input;
  const cur = w?.current;
  const days = w?.daily.slice(0, 2) ?? [];
  const pending = (loading: boolean) => (loading ? LOADING : NO_DATA);

  // Weather
  let weather: Topic = {
    key: 'weather',
    title: t2('আবহাওয়া', 'Weather'),
    value: pending(input.weatherLoading),
    level: 'info',
    details: [],
    advice: RETRY,
    source: 'Open-Meteo',
    events: [],
  };
  if (cur) {
    const storm = cur.code >= 95 || days.some((d) => d.code >= 95);
    const fog = cur.visibility != null && cur.visibility < 1000;
    const hot = cur.feels >= 36;
    const cold = cur.temp <= 10;
    const level: TopicLevel = storm || cur.feels >= 41 ? 'alert' : hot || cold || fog ? 'warn' : 'ok';
    const note = storm
      ? t2(' · বজ্রঝড়ের সম্ভাবনা', ' · thunderstorms likely')
      : hot
        ? t2(' · প্রচণ্ড গরম', ' · very hot')
        : cold
          ? t2(' · শৈত্যপ্রবাহের মতো ঠান্ডা', ' · cold-wave level')
          : fog
            ? t2(' · ঘন কুয়াশা', ' · dense fog')
            : t2('', '');
    const details = [
      t2(`এখন ${bnNum(cur.temp)}°C, অনুভূত ${bnNum(cur.feels)}°C`, `Now ${cur.temp}°C, feels like ${cur.feels}°C`),
      t2(`আর্দ্রতা ${bnNum(cur.humidity)}%`, `Humidity ${cur.humidity}%`),
      ...days.map((d, i) => t2(`${i ? 'আগামীকাল' : 'আজ'}: ${bnNum(d.max)}° / ${bnNum(d.min)}°`, `${i ? 'Tomorrow' : 'Today'}: ${d.max}° / ${d.min}°`)),
    ];
    if (cur.visibility != null) details.push(t2(`দৃষ্টিসীমা ${bnNum(Math.round(cur.visibility / 100) / 10)} কিমি`, `Visibility ${Math.round(cur.visibility / 100) / 10} km`));
    if (days[0]?.uvMax != null) details.push(t2(`সর্বোচ্চ UV ${bnNum(Math.round(days[0].uvMax))}`, `Max UV ${Math.round(days[0].uvMax)}`));
    weather = {
      ...weather,
      level,
      value: t2(`${bnNum(cur.temp)}°, অনুভূত ${bnNum(cur.feels)}°${note.bn}`, `${cur.temp}°, feels ${cur.feels}°${note.en}`),
      details,
      advice: storm
        ? t2(
            'বজ্রপাতের সময় খোলা মাঠ, নদী ও উঁচু গাছ থেকে দূরে থাকুন। পাকা ঘরে আশ্রয় নিন।',
            'During lightning stay away from open fields, rivers and tall trees. Shelter in a solid building.',
          )
        : hot
          ? t2('দুপুর ১২টা–৩টা রোদে কম থাকুন, বারবার পানি খান, হালকা কাপড় পরুন।', 'Avoid the sun from 12 to 3 pm, drink water often, wear light clothes.')
          : cold
            ? t2('রাতে গরম কাপড় ও কম্বল সাথে রাখুন, বিশেষ করে পাহাড় ও নদীর পাড়ে।', 'Carry warm layers for the night, especially in the hills and by rivers.')
            : fog
              ? t2('কুয়াশায় ভোরে সড়ক ও নৌপথে দেরি হতে পারে। সকাল ৯টার পরে রওনা দেওয়া নিরাপদ।', 'Fog can delay roads and ferries at dawn. Leaving after 9 am is safer.')
              : t2('ভ্রমণের জন্য আবহাওয়া ঠিক আছে।', 'Weather is fine for travel.'),
    };
  }

  // Wind & storms
  const storms = hazards.filter((h) => h.kind === 'storm');
  let wind: Topic = {
    key: 'wind',
    title: t2('বাতাস ও ঝড়', 'Wind & storms'),
    value: pending(input.weatherLoading),
    level: 'info',
    details: [],
    advice: RETRY,
    source: 'Open-Meteo · NASA EONET · GDACS',
    events: storms,
  };
  if (cur || storms.length) {
    const gust = Math.max(cur?.gusts ?? 0, ...days.map((d) => d.gustMax ?? 0));
    const gustLevel: TopicLevel = !cur ? 'info' : gust >= 75 ? 'alert' : gust >= 50 ? 'warn' : 'ok';
    const s = storms[0];
    const level = worst(gustLevel, ...storms.map(eventLevel));
    wind = {
      ...wind,
      level,
      value: s ? t2(`${s.title}, ${bnNum(s.km)} কিমি দূরে`, `${s.title}, ${s.km} km away`) : t2(`দমকা হাওয়া সর্বোচ্চ ${bnNum(gust)} কিমি/ঘ`, `Gusts up to ${gust} km/h`),
      details: cur
        ? [
            t2(`এখন বাতাস ${bnNum(cur.wind)} কিমি/ঘ, দমকা ${bnNum(cur.gusts)} কিমি/ঘ`, `Wind now ${cur.wind} km/h, gusts ${cur.gusts} km/h`),
            t2(`দুই দিনে সর্বোচ্চ দমকা ${bnNum(gust)} কিমি/ঘ`, `Strongest gust in 2 days ${gust} km/h`),
          ]
        : [],
      advice:
        level === 'alert'
          ? t2(
              'নৌ ও সমুদ্র ভ্রমণ বাতিল করুন। আবহাওয়া অধিদপ্তরের সংকেত মেনে চলুন, প্রয়োজনে আশ্রয়কেন্দ্রে যান। তথ্য: ১০৯০।',
              'Cancel boat and sea trips. Follow the Met Department signals and go to a shelter if told to. Info: 1090.',
            )
          : level === 'warn'
            ? t2('ছোট নৌকা ও স্পিডবোট এড়িয়ে চলুন, সৈকতে সাবধান থাকুন।', 'Avoid small boats and speedboats; take care on beaches.')
            : t2('ঝড়ের কোনো সংকেত নেই।', 'No storm signals.'),
    };
  }

  // Rain & floods
  const floods = hazards.filter((h) => h.kind === 'flood' || h.kind === 'landslide');
  let rain: Topic = {
    key: 'rain',
    title: t2('বৃষ্টি, বন্যা ও ভূমিধস', 'Rain, floods & landslides'),
    value: pending(input.weatherLoading),
    level: 'info',
    details: [],
    advice: RETRY,
    source: 'Open-Meteo · NASA EONET · GDACS',
    events: floods,
  };
  if (days.length || floods.length) {
    const mm = Math.max(0, ...days.map((d) => d.rainMm ?? 0));
    const prob = Math.max(0, ...days.map((d) => d.rain ?? 0));
    const rainLevel: TopicLevel = !days.length ? 'info' : mm >= 89 ? 'alert' : mm >= 44 ? 'warn' : 'ok';
    const f = floods[0];
    const mmR = Math.round(mm);
    const level = worst(rainLevel, ...floods.map(eventLevel));
    rain = {
      ...rain,
      level,
      value: f
        ? t2(`${f.title}, ${bnNum(f.km)} কিমি দূরে`, `${f.title}, ${f.km} km away`)
        : mmR > 0
          ? t2(`দুই দিনে ${bnNum(mmR)} মিমি পর্যন্ত · ${bnNum(prob)}% সম্ভাবনা`, `Up to ${mmR} mm in 2 days · ${prob}% chance`)
          : t2('দুই দিনে বৃষ্টির সম্ভাবনা কম', 'Little rain expected in 2 days'),
      details: days.map((d, i) =>
        t2(
          `${i ? 'আগামীকাল' : 'আজ'}: ${bnNum(Math.round(d.rainMm ?? 0))} মিমি, সম্ভাবনা ${bnNum(d.rain ?? 0)}%`,
          `${i ? 'Tomorrow' : 'Today'}: ${Math.round(d.rainMm ?? 0)} mm, ${d.rain ?? 0}% chance`,
        ),
      ),
      advice:
        level === 'alert'
          ? t2(
              'পাহাড়ি ঢাল ও নদীর পাড় থেকে দূরে থাকুন। ভূমিধস ও আকস্মিক বন্যার ঝুঁকি আছে, ভ্রমণ পিছিয়ে দিন।',
              'Keep away from hill slopes and riverbanks. Landslides and flash floods are possible; postpone travel.',
            )
          : level === 'warn'
            ? t2('ভারী বৃষ্টিতে পাহাড়ি রাস্তা পিচ্ছিল হয়। ছাতা/রেইনকোট নিন, ঢাল এড়িয়ে চলুন।', 'Heavy rain makes hill roads slippery. Carry rain gear and avoid steep slopes.')
            : t2('বৃষ্টি বা বন্যার কোনো ঝুঁকি দেখা যাচ্ছে না।', 'No rain or flood risk seen.'),
    };
  }

  // Air
  let air: Topic = {
    key: 'air',
    title: t2('বায়ুর মান', 'Air quality'),
    value: pending(input.airLoading),
    level: 'info',
    details: [],
    advice: RETRY,
    source: 'Open-Meteo Air Quality (CAMS)',
    events: [],
  };
  if (input.aqi != null) {
    const band = aqiBand(input.aqi);
    air = {
      ...air,
      level: band.level,
      value: t2(`AQI ${bnNum(input.aqi)} · ${band.bn}`, `AQI ${input.aqi} · ${band.en}`),
      details: [
        t2(`US AQI ${bnNum(input.aqi)} (${band.bn})`, `US AQI ${input.aqi} (${band.en})`),
        ...(input.pm25 != null ? [t2(`PM2.5: ${bnNum(input.pm25)} µg/m³`, `PM2.5: ${input.pm25} µg/m³`)] : []),
      ],
      advice:
        band.level === 'alert'
          ? t2(
              'বাইরে কম থাকুন, N95 মাস্ক পরুন। শিশু, বয়স্ক ও শ্বাসকষ্টের রোগীরা বিশেষ সাবধান।',
              'Limit time outside and wear an N95 mask. Children, older people and asthma patients take extra care.',
            )
          : band.level === 'warn'
            ? t2('দীর্ঘ সময় বাইরে থাকলে মাস্ক পরুন, বিশেষ করে শ্বাসকষ্ট থাকলে।', 'Wear a mask for long stays outdoors, especially with breathing problems.')
            : t2('বাতাস ভালো, বাইরে ঘোরার জন্য ঠিক আছে।', 'Air is fine for being outdoors.'),
    };
  }

  // Earthquakes
  const quakes = hazards.filter((h) => h.kind === 'quake');
  const big = quakes.reduce<NearHazard | null>((m, h) => ((h.magnitude ?? 0) > (m?.magnitude ?? 0) ? h : m), null);
  const quakeLevel: TopicLevel =
    input.hazardsLoading && !quakes.length ? 'info' : big ? (big.magnitude! >= 6 && big.km <= 300 ? 'alert' : big.magnitude! >= 5 ? 'warn' : 'ok') : 'ok';
  const quake: Topic = {
    key: 'quake',
    title: t2('ভূমিকম্প', 'Earthquakes'),
    level: quakeLevel,
    value: big
      ? t2(
          `৭ দিনে ${bnNum(quakes.length)}টি · সর্বোচ্চ ${bnNum(big.magnitude!)} মাত্রা, ${bnNum(big.km)} কিমি দূরে`,
          `${quakes.length} in 7 days · largest M${big.magnitude}, ${big.km} km away`,
        )
      : input.hazardsLoading
        ? LOADING
        : t2('৭ দিনে উল্লেখযোগ্য কোনো কম্পন নেই', 'No notable quakes in 7 days'),
    details: [t2('৫০০ কিমির মধ্যে, ৩+ মাত্রা, গত ৭ দিন', 'Within 500 km, magnitude 3+, last 7 days')],
    advice:
      quakeLevel === 'alert' || quakeLevel === 'warn'
        ? t2(
            'আফটারশক হতে পারে। কম্পন হলে টেবিলের নিচে আশ্রয় নিন, লিফট ব্যবহার করবেন না, খোলা জায়গায় যান।',
            'Aftershocks are possible. During shaking take cover under a table, avoid lifts, then move to open ground.',
          )
        : t2('ছোট কম্পন সাধারণ ব্যাপার, ভ্রমণে প্রভাব নেই।', 'Small tremors are common and do not affect travel.'),
    source: 'USGS',
    events: quakes,
  };

  // Official disaster alerts (GDACS) + NASA events
  const others = hazards.filter((h) => h.kind !== 'quake');
  const top = others[0];
  const alertsLevel: TopicLevel = input.hazardsLoading && !others.length ? 'info' : worst('ok', ...others.map((h) => (h.level === 'info' ? 'ok' : h.level)));
  const alerts: Topic = {
    key: 'alerts',
    title: t2('দুর্যোগ সতর্কতা', 'Disaster alerts'),
    level: alertsLevel,
    value: top
      ? t2(`${bnNum(others.length)}টি সক্রিয় · ${top.source}`, `${others.length} active · ${top.source}`)
      : input.hazardsLoading
        ? LOADING
        : t2('কাছাকাছি কোনো সতর্কতা নেই', 'No alerts nearby'),
    details: [t2('স্যাটেলাইটে দেখা ঝড়, বন্যা, আগুন ও ভূমিধস, আর জাতিসংঘের GDACS সতর্কতা', 'Storms, floods, fires and landslides seen by satellite, plus UN GDACS alerts')],
    advice:
      alertsLevel === 'alert'
        ? t2('সরকারি নির্দেশনা মেনে চলুন, ভ্রমণ পিছিয়ে দিন। দুর্যোগ তথ্য: ১০৯০, জরুরি: ৯৯৯।', 'Follow official instructions and postpone travel. Disaster info: 1090, emergency: 999.')
        : alertsLevel === 'warn'
          ? t2('রওনা দেওয়ার আগে স্থানীয় খবর ও ১০৯০ নম্বরে সর্বশেষ তথ্য জেনে নিন।', 'Before leaving, check local news and call 1090 for the latest.')
          : t2('কাছাকাছি কোনো সক্রিয় দুর্যোগ নেই।', 'No active disasters nearby.'),
    source: 'NASA EONET · GDACS',
    events: others,
  };

  return [weather, wind, rain, air, quake, alerts];
}

export const overallLevel = (topics: Topic[]) => worst(...topics.map((t) => t.level));
