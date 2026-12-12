// i18n-check: bilingual-inline
/**
 * Live conditions for one place: current weather, next 24 hours, 7 days,
 * air quality, waves on the coast, nearby natural hazards (NASA EONET, GDACS,
 * USGS) and the latest NASA satellite picture. Every block names its source
 * and age; a feed that fails hides only its own block.
 */
import { Image } from 'expo-image';
import {
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSun,
  Droplets,
  Flame,
  Leaf,
  Moon,
  Mountain,
  Satellite,
  ShieldCheck,
  Sun,
  Sunrise,
  Sunset,
  Thermometer,
  TriangleAlert,
  Waves,
  Wind,
  Activity,
  type LucideIcon,
} from 'lucide-react-native';
import { createElement, useState } from 'react';
import { Linking, Pressable, ScrollView, View } from 'react-native';

import { formatKm, formatNumber, timeAgo, useT, type Lang } from '@/i18n';
import { hazardKindLabel, useNearbyHazards, useSatellite, type HazardKind, type HazardLevel, type NearHazard } from '@/services/hazards';
import { aqiBand, clock, dayLabel, skyLabel, useAirQuality, useLiveWeather, useMarine } from '@/services/weather';
import { colors, live, themed } from '@/theme/tokens';

import { Txt } from './Txt';

const L = (lang: Lang, bn: string, en: string) => (lang === 'bn' ? bn : en);

/** Weather icon for a WMO code, with night variants. */
export function skyIcon(code: number, isDay = true): LucideIcon {
  if (code === 0) return isDay ? Sun : Moon;
  if (code <= 2) return isDay ? CloudSun : CloudMoon;
  if (code === 3) return Cloud;
  if (code === 45 || code === 48) return CloudFog;
  if (code >= 95) return CloudLightning;
  if (code >= 51 && code <= 57) return CloudDrizzle;
  return CloudRain;
}

const HAZARD_ICON: Record<HazardKind, LucideIcon> = {
  storm: Wind,
  flood: Waves,
  fire: Flame,
  landslide: Mountain,
  quake: Activity,
  volcano: Flame,
  drought: Sun,
  other: TriangleAlert,
};

export const LEVEL_TONE: Record<HazardLevel | 'ok', { bg: string; fg: string; dot: string }> = live(() => ({
  ok: { bg: colors.okTint, fg: colors.okText, dot: '#2BA35A' },
  info: { bg: colors.infoTint, fg: themed('#1F5F8B', '#8CC8F0'), dot: '#1F5F8B' },
  warn: { bg: colors.warnTint, fg: colors.warnText, dot: colors.warn },
  alert: { bg: themed('#FBE1E2', '#3A1C20'), fg: themed('#B4262B', '#FF9EA1'), dot: colors.red },
}));

const hour = (iso: string, lang: Lang, i: number) => {
  if (i === 0) return L(lang, 'এখন', 'Now');
  const h = Number(iso.slice(11, 13));
  const h12 = h % 12 || 12;
  return lang === 'bn' ? `${formatNumber(h12, lang)}টা` : `${h12}${h < 12 ? 'am' : 'pm'}`;
};

export function LiveConditions({ lat, lng, name }: { lat: number; lng: number; name?: string }) {
  const { lang } = useT();
  const w = useLiveWeather(lat, lng);
  const air = useAirQuality(lat, lng);
  const wave = useMarine(lat, lng);
  const hz = useNearbyHazards(lat, lng);
  const sat = useSatellite(lat, lng);
  const [week, setWeek] = useState(false);
  const num = (v: number) => formatNumber(v, lang);

  const cur = w.data?.current;
  const today = w.data?.daily[0];

  return (
    <View style={{ gap: 12 }}>
      {/* Now */}
      <View style={{ backgroundColor: colors.surface, borderRadius: 22, padding: 16, gap: 14 }}>
        {cur ? (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: cur.isDay ? colors.limeTint : '#E4E6F2', alignItems: 'center', justifyContent: 'center' }}>
                <Glyph icon={skyIcon(cur.code, cur.isDay)} size={34} color={(cur.isDay ? colors.text : colors.ink)} strokeWidth={2} />
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
                  <Txt size={44} weight={800} style={{ lineHeight: 50 }}>
                    {num(cur.temp)}
                  </Txt>
                  <Txt size={20} weight={700} style={{ marginTop: 4 }}>
                    °C
                  </Txt>
                </View>
                <Txt size={14.5} weight={600} color={colors.text2} numberOfLines={1}>
                  {`${skyLabel(cur.code, lang, cur.isDay)} · ${L(lang, 'অনুভূত', 'Feels')} ${num(cur.feels)}°`}
                </Txt>
              </View>
              {today ? (
                <View style={{ alignItems: 'flex-end', gap: 2 }}>
                  <Txt size={13} color={colors.text3}>
                    {L(lang, 'আজ', 'Today')}
                  </Txt>
                  <Txt size={15} weight={800}>{`${num(today.max)}° / ${num(today.min)}°`}</Txt>
                </View>
              ) : null}
            </View>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Chip icon={Droplets} text={`${L(lang, 'আর্দ্রতা', 'Humidity')} ${num(cur.humidity)}%`} />
              <Chip
                icon={Wind}
                text={lang === 'bn' ? `বাতাস ${num(cur.wind)} কিমি/ঘ · দমকা ${num(cur.gusts)}` : `Wind ${cur.wind} km/h · gusts ${cur.gusts}`}
                level={cur.gusts >= 75 ? 'alert' : cur.gusts >= 50 ? 'warn' : undefined}
              />
              {today?.uvMax != null ? <Chip icon={Sun} text={`UV ${num(Math.round(today.uvMax))}`} level={today.uvMax >= 8 ? 'warn' : undefined} /> : null}
              {air.data?.aqi != null ? <AqiChip aqi={air.data.aqi} lang={lang} /> : null}
              {wave.data != null ? (
                <Chip
                  icon={Waves}
                  text={lang === 'bn' ? `ঢেউ ${num(Math.round(wave.data * 10) / 10)} মি` : `Waves ${Math.round(wave.data * 10) / 10} m`}
                  level={wave.data >= 2.5 ? 'warn' : undefined}
                />
              ) : null}
              {cur.visibility != null && cur.visibility < 2000 ? (
                <Chip icon={CloudFog} text={lang === 'bn' ? `দৃষ্টিসীমা ${num(Math.round(cur.visibility))} মি` : `Visibility ${Math.round(cur.visibility)} m`} level="warn" />
              ) : null}
              {cur.feels >= 38 ? <Chip icon={Thermometer} text={L(lang, 'প্রচণ্ড গরম, পানি খান', 'Very hot, keep hydrated')} level="warn" /> : null}
            </View>

            {/* Next 24 hours */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {w.data!.hourly.map((h, i) => {
                return (
                  <View
                    key={h.time}
                    style={{ width: 54, alignItems: 'center', gap: 4, paddingVertical: 8, borderRadius: 16, backgroundColor: i === 0 ? colors.lime : colors.paper }}
                  >
                    <Txt size={12} weight={700} color={i === 0 ? colors.ink : colors.text2}>
                      {hour(h.time, lang, i)}
                    </Txt>
                    <Glyph icon={skyIcon(h.code, h.isDay)} size={20} color={(i === 0 ? colors.ink : colors.text)} />
                    <Txt color={(i === 0 ? colors.ink : colors.text)} size={14} weight={800}>{`${num(h.temp)}°`}</Txt>
                    <Txt size={11} weight={600} color={h.rain != null && h.rain >= 40 ? themed('#1F5F8B', '#8CC8F0') : colors.text4}>
                      {h.rain != null ? `${num(h.rain)}%` : ' '}
                    </Txt>
                  </View>
                );
              })}
            </ScrollView>

            {today?.sunrise ? (
              <View style={{ flexDirection: 'row', gap: 16 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Sunrise size={18} color={colors.warnText} />
                  <Txt size={14} weight={600}>
                    {lang === 'bn' ? `সূর্যোদয় ${toBn(clock(today.sunrise), lang)}` : `Sunrise ${clock(today.sunrise)}`}
                  </Txt>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Sunset size={18} color={colors.warnText} />
                  <Txt size={14} weight={600}>
                    {lang === 'bn' ? `সূর্যাস্ত ${toBn(clock(today.sunset), lang)}` : `Sunset ${clock(today.sunset)}`}
                  </Txt>
                </View>
              </View>
            ) : null}

            {/* 7 days */}
            <Pressable
              onPress={() => setWeek((v) => !v)}
              accessibilityRole="button"
              accessibilityState={{ expanded: week }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4 }}
            >
              <Txt size={15} weight={700} color={colors.teal} style={{ flex: 1 }}>
                {L(lang, '৭ দিনের পূর্বাভাস', '7-day forecast')}
              </Txt>
              {week ? <ChevronUp size={20} color={colors.teal} /> : <ChevronDown size={20} color={colors.teal} />}
            </Pressable>
            {week
              ? w.data!.daily.map((d, i) => {
                  return (
                    <View key={d.date} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <Txt size={14.5} weight={600} style={{ width: 96 }} numberOfLines={1}>
                        {dayLabel(d.date, i, lang)}
                      </Txt>
                      <Glyph icon={skyIcon(d.code)} size={20} color={colors.text} />
                      <Txt size={13} color={colors.text2} style={{ flex: 1 }} numberOfLines={1}>
                        {d.rain != null && d.rain >= 20 ? `${skyLabel(d.code, lang)} · ${num(d.rain)}%` : skyLabel(d.code, lang)}
                      </Txt>
                      <Txt size={14.5} weight={800}>{`${num(d.max)}° / ${num(d.min)}°`}</Txt>
                    </View>
                  );
                })
              : null}
          </>
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Cloud size={22} color={colors.text3} />
            <Txt size={14} color={colors.text2} style={{ flex: 1 }}>
              {w.isError ? L(lang, 'আবহাওয়া এখন পাওয়া যাচ্ছে না', 'Weather unavailable right now') : L(lang, 'আবহাওয়া লোড হচ্ছে…', 'Loading weather…')}
            </Txt>
          </View>
        )}
        <Txt size={11} color={colors.text3} style={{ textAlign: 'right' }}>
          {w.data ? `Open-Meteo · ${timeAgo(new Date(w.data.fetchedAt).toISOString(), lang)}` : 'Open-Meteo'}
        </Txt>
      </View>

      {/* Hazards */}
      <HazardList items={hz.items} loading={hz.loading} failed={hz.failed} fetchedAt={hz.fetchedAt} name={name} />

      {/* NASA satellite */}
      {sat.data ? (
        <View style={{ backgroundColor: colors.ink, borderRadius: 22, overflow: 'hidden' }}>
          <Image
            source={{ uri: sat.data.uri }}
            style={{ height: 190 }}
            contentFit="cover"
            transition={300}
            cachePolicy="disk"
            accessibilityLabel={L(lang, 'স্যাটেলাইট ছবি', 'Satellite image')}
          />
          <View
            style={{
              position: 'absolute',
              left: '50%',
              marginLeft: -7,
              top: 95 - 7,
              width: 14,
              height: 14,
              borderRadius: 7,
              borderWidth: 3,
              borderColor: colors.lime,
              backgroundColor: 'rgba(20,21,24,0.4)',
            }}
          />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 }}>
            <Satellite size={20} color={colors.lime} />
            <View style={{ flex: 1 }}>
              <Txt size={15} weight={700} color={colors.white}>
                {L(lang, 'স্যাটেলাইট থেকে দেখা', 'Seen from space')}
              </Txt>
              <Txt size={12} color="#A3A6AC">
                {`NASA MODIS Terra · ${formatDate(sat.data.date, lang)}`}
              </Txt>
            </View>
          </View>
        </View>
      ) : null}

      <Txt size={11} color={colors.text3} align="center">
        Open-Meteo · NASA EONET · GDACS · USGS · NASA GIBS
      </Txt>
    </View>
  );
}

const toBn = (s: string, lang: Lang) => (lang === 'bn' ? s.replace(/[0-9]/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]) : s);

const BN_MON = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
const EN_MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function formatDate(ymd: string, lang: Lang) {
  const [, m, d] = ymd.split('-').map(Number);
  return lang === 'bn' ? `${formatNumber(d, lang)} ${BN_MON[m - 1]}` : `${d} ${EN_MON[m - 1]}`;
}

/** Renders an icon chosen at runtime (keeps the React compiler happy). */
export function Glyph({ icon, ...props }: { icon: LucideIcon; size?: number; color?: string; strokeWidth?: number }) {
  return createElement(icon, props);
}

function AqiChip({ aqi, lang }: { aqi: number; lang: Lang }) {
  const band = aqiBand(aqi);
  return <Chip icon={Leaf} text={`AQI ${formatNumber(aqi, lang)} · ${band[lang]}`} level={band.level === 'ok' ? undefined : band.level} />;
}

function Chip({ icon: Icon, text, level }: { icon: LucideIcon; text: string; level?: 'warn' | 'alert' }) {
  const tone = level ? LEVEL_TONE[level] : { bg: colors.paper, fg: colors.text };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: 12, borderRadius: 17, backgroundColor: tone.bg }}>
      <Icon size={15} color={tone.fg} />
      <Txt size={13} weight={600} color={tone.fg} numberOfLines={1}>
        {text}
      </Txt>
    </View>
  );
}

export function HazardList({
  items,
  loading,
  failed,
  fetchedAt,
  name,
  max = 4,
}: {
  items: NearHazard[];
  loading: boolean;
  failed: string[];
  fetchedAt: number | null;
  name?: string;
  max?: number;
}) {
  const { lang } = useT();
  const shown = items.slice(0, max);
  return (
    <View style={{ backgroundColor: colors.surface, borderRadius: 22, padding: 16, gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <TriangleAlert size={18} color={colors.text} />
        <Txt size={16} weight={700} style={{ flex: 1 }}>
          {L(lang, 'দুর্যোগ ও প্রাকৃতিক ঘটনা', 'Disasters & natural events')}
        </Txt>
      </View>
      {shown.length === 0 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <ShieldCheck size={20} color={colors.okText} />
          <Txt size={14.5} color={colors.text2} style={{ flex: 1 }}>
            {loading
              ? L(lang, 'স্যাটেলাইট ও সতর্কতা দেখা হচ্ছে…', 'Checking satellites and alerts…')
              : name
                ? lang === 'bn'
                  ? `${name}-এর কাছাকাছি কোনো দুর্যোগ সতর্কতা নেই`
                  : `No disaster alerts near ${name}`
                : L(lang, 'কাছাকাছি কোনো দুর্যোগ সতর্কতা নেই', 'No disaster alerts nearby')}
          </Txt>
        </View>
      ) : (
        shown.map((h) => {
          const Icon = HAZARD_ICON[h.kind];
          const tone = LEVEL_TONE[h.level];
          return (
            <Pressable
              key={h.id}
              disabled={!h.url}
              onPress={() => h.url && Linking.openURL(h.url)}
              accessibilityRole={h.url ? 'link' : undefined}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}
            >
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: tone.bg, alignItems: 'center', justifyContent: 'center' }}>
                <Icon size={20} color={tone.fg} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Txt size={14.5} weight={700} numberOfLines={1}>
                  {h.kind === 'quake' && h.magnitude != null
                    ? lang === 'bn'
                      ? `ভূমিকম্প, মাত্রা ${formatNumber(h.magnitude, lang)}`
                      : `Earthquake, magnitude ${h.magnitude}`
                    : `${hazardKindLabel(h.kind, lang)} · ${h.title}`}
                </Txt>
                <Txt size={12.5} color={colors.text3} numberOfLines={1}>
                  {`${lang === 'bn' ? `${formatKm(h.km, lang)} দূরে` : `${formatKm(h.km, lang)} away`} · ${h.source} · ${timeAgo(h.date, lang)}`}
                </Txt>
              </View>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: tone.dot }} />
            </Pressable>
          );
        })
      )}
      <Txt size={11} color={colors.text3} style={{ textAlign: 'right' }}>
        {[
          fetchedAt ? `${L(lang, 'হালনাগাদ', 'Updated')} ${timeAgo(new Date(fetchedAt).toISOString(), lang)}` : null,
          failed.length ? `${failed.join(', ')} ${L(lang, 'এখন পাওয়া যাচ্ছে না', 'unavailable now')}` : null,
        ]
          .filter(Boolean)
          .join(' · ') || 'NASA EONET · GDACS · USGS'}
      </Txt>
    </View>
  );
}
