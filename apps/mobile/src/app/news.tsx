/**
 * Travel alerts & news. A live map of Bangladesh on a quiet backdrop (the rest of the world
 * dimmed), districts under current warnings breathing red / amber with their names on them; below,
 * the stories as a deck of notes. Swipe the deck and the camera flies to that story's district;
 * tap a glowing district and the deck turns to its story.
 */
import { router } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useMemo, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { BD, boxOf, fitBox } from '@/components/ExploreMap';
import { frame, MapCanvas, type MapHandle, type Marker, type View3 } from '@/components/InteractiveMap';
import { districtName, NewsCredit, newsZones, RIBBON, StoryDeck, useNewsRisk } from '@/components/news';
import { Txt } from '@/components/Txt';
import { IconButton } from '@/components/ui';
import BD_DISTRICTS from '@/data/bd-districts.json';
import map from '@/data/bd-map.json';
import { DISTRICTS } from '@/data/districts';
import { timeAgo, useT } from '@/i18n';
import type { Story } from '@/services/news';
import { colors, currentScheme } from '@/theme/tokens';

const SHAPES = BD_DISTRICTS as Record<string, number[][][]>;

/** Bangladesh's outline in degrees (from the splash map's projection), for dimming the rest. */
const BD_RINGS: [number, number][][] = (() => {
  const [a, b, c] = map.project.x;
  const [d, e, f] = map.project.y;
  const det = a * e - b * d;
  return map.outline
    .split('M')
    .filter((x) => x.trim())
    .map((sub) =>
      [...sub.matchAll(/(-?[\d.]+)[ ,](-?[\d.]+)/g)].map((m) => {
        const x = Number(m[1]);
        const y = Number(m[2]);
        return [((x - c) * e - b * (y - f)) / det, (a * (y - f) - d * (x - c)) / det] as [number, number];
      }),
    );
})();

/** Ray-casting point-in-polygon on [lng, lat] rings. */
function inside(lat: number, lng: number, rings: number[][][]) {
  let hit = false;
  for (const r of rings) {
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [xi, yi] = r[i];
      const [xj, yj] = r[j];
      if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) hit = !hit;
    }
  }
  return hit;
}

function Dim({ toXY, w, h }: { toXY: (lat: number, lng: number) => { x: number; y: number }; w: number; h: number }) {
  const M = 900;
  const holes = BD_RINGS.map((r) => r.map(([lng, lat], i) => `${i ? 'L' : 'M'}${(toXY(lat, lng).x + M).toFixed(1)} ${(toXY(lat, lng).y + M).toFixed(1)}`).join(' ') + 'Z').join(' ');
  const W2 = w + 2 * M;
  const H2 = h + 2 * M;
  return (
    <Svg pointerEvents="none" width={W2} height={H2} style={{ position: 'absolute', left: -M, top: -M }}>
      <Path d={`M0 0H${W2}V${H2}H0Z ${holes}`} fill={colors.paper} fillOpacity={0.62} fillRule="evenodd" />
      <Path d={holes} fill="none" stroke={colors.text} strokeOpacity={0.35} strokeWidth={1.4} />
    </Svg>
  );
}

type Filter = 'all' | 'alert' | 'warn';

export default function NewsScreen() {
  const { t, n, lang } = useT();
  const insets = useSafeAreaInsets();
  const { width: W, height: H } = useWindowDimensions();
  const { data, isLoading, isError, refetch, isRefetching, risk } = useNewsRisk();
  const [filter, setFilter] = useState<Filter>('all');
  const [focus, setFocus] = useState<number | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const mapH = Math.round(Math.min(H * 0.46, 420));
  const mapRef = useRef<MapHandle>(null);
  const [start] = useState(() => fitBox(BD, W, mapH, insets.top + 40, 40));
  const [cam, setCam] = useState<{ v: View3; w: number; h: number }>({ v: start, w: W, h: mapH });

  const stories = useMemo(() => (data?.stories ?? []).filter((s) => filter === 'all' || s.severity === filter), [data, filter]);

  /** Fly to a story's districts, or the whole country for nationwide news. */
  const flyTo = (s: Story | undefined) => {
    const rings = (s?.districts ?? []).flatMap((d) => SHAPES[d] ?? []);
    const v = rings.length
      ? fitBox(boxOf(rings.flat().map(([lng, lat]) => ({ lat, lng }))), W, mapH, insets.top + 60, 60, 9.5)
      : fitBox(BD, W, mapH, insets.top + 40, 40);
    mapRef.current?.flyTo(v, v.zoom);
  };

  const onTap = (x: number, y: number) => {
    const p = frame(cam.v, cam.w, cam.h).fromXY(x, y);
    const hit = [...risk.keys()].find((slug) => SHAPES[slug] && inside(p.lat, p.lng, SHAPES[slug]));
    if (!hit) return;
    const i = stories.findIndex((s) => s.districts.includes(hit));
    if (i >= 0) {
      setFocus(i);
      flyTo(stories[i]);
    }
  };

  // District names on the glowing zones.
  const labels: Marker[] = [...risk.entries()].flatMap(([slug, sev]) => {
    const c = DISTRICTS[slug];
    if (!c) return [];
    return [
      {
        key: `l:${slug}`,
        lat: c.lat,
        lng: c.lng,
        ax: 70,
        ay: 10,
        node: (
          <View style={{ width: 140, alignItems: 'center' }}>
            <Txt
              size={13}
              weight={800}
              color={RIBBON[sev === 'alert' ? 'alert' : 'warn'].fold}
              numberOfLines={1}
              style={{ textShadowColor: 'rgba(255,255,255,0.95)', textShadowRadius: 5, textShadowOffset: { width: 0, height: 0 } }}
            >
              {districtName(slug, lang)}
            </Txt>
          </View>
        ),
      },
    ];
  });

  const zones = newsZones(risk, cam.w, cam.h);
  const dark = currentScheme() === 'dark';

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <ScrollView
        scrollEnabled={!busy}
        contentContainerStyle={{ paddingBottom: insets.bottom + 40, gap: 14 }}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ height: mapH }}>
          <MapCanvas
            ref={mapRef}
            center={start}
            zoom={start.zoom}
            oneFinger
            markers={labels}
            tiles={{ style: dark ? 'dataviz-dark' : 'dataviz', ext: 'png' }}
            onSingleTap={onTap}
            onInteract={setBusy}
            onViewChange={(v, s) => setCam({ v, w: s.w, h: s.h })}
            underlay={(toXY) => (
              <>
                <Dim toXY={toXY} w={cam.w} h={cam.h} />
                {zones ? zones(toXY) : null}
              </>
            )}
          />
          <Svg pointerEvents="none" width="100%" height={80} style={{ position: 'absolute', left: 0, bottom: 0 }} preserveAspectRatio="none" viewBox="0 0 10 80">
            <Defs>
              <LinearGradient id="newsFade" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={colors.paper} stopOpacity={0} />
                <Stop offset="1" stopColor={colors.paper} stopOpacity={1} />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="10" height="80" fill="url(#newsFade)" />
          </Svg>
          <View style={{ position: 'absolute', top: insets.top + 8, left: 16 }}>
            <IconButton icon={ChevronLeft} label={t('ফিরে যান')} onPress={() => router.back()} />
          </View>
          <Txt size={12} weight={600} color={colors.text3} style={{ position: 'absolute', left: 20, bottom: 22 }}>
            {t('রঙিন জেলায় ট্যাপ করুন')}
          </Txt>
        </View>

        <View style={{ paddingHorizontal: 20, gap: 4 }}>
          <Txt size={30} weight={800}>
            {t('ভ্রমণ সতর্কতা ও খবর')}
          </Txt>
          <Txt size={13.5} color={colors.text3}>
            {risk.size
              ? lang === 'bn'
                ? `${n(risk.size)}টি জেলায় এখন সতর্কতা`
                : `Warnings in ${risk.size} ${risk.size === 1 ? 'district' : 'districts'} now`
              : t('এখন কোনো জেলায় বড় সতর্কতা নেই')}
            {data?.refreshedAt ? ` · ${t('হালনাগাদ')} ${timeAgo(data.refreshedAt, lang)}` : ''}
          </Txt>
        </View>

        {/* Plain text tabs, the active one underlined in lime */}
        <View style={{ flexDirection: 'row', gap: 22, paddingHorizontal: 20 }}>
          {(
            [
              ['all', 'সব'],
              ['alert', 'জরুরি'],
              ['warn', 'সতর্কতা'],
            ] as [Filter, string][]
          ).map(([k, label]) => (
            <Pressable
              key={k}
              onPress={() => {
                setFilter(k);
                setFocus(undefined);
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: filter === k }}
              hitSlop={8}
            >
              <Txt size={16} weight={filter === k ? 800 : 600} color={filter === k ? colors.text : colors.text3}>
                {t(label)}
              </Txt>
              <View style={{ height: 4, borderRadius: 2, marginTop: 3, backgroundColor: filter === k ? colors.lime : 'transparent' }} />
            </Pressable>
          ))}
        </View>

        {isLoading ? (
          <Txt size={15} color={colors.text2} style={{ paddingHorizontal: 20 }}>
            {t('খবর আনা হচ্ছে…')}
          </Txt>
        ) : isError ? (
          <Pressable onPress={() => void refetch()} style={{ paddingHorizontal: 20 }}>
            <Txt size={15} color={colors.text2}>
              {t('খবর আনা যায়নি। আবার চেষ্টা করতে ট্যাপ করুন।')}
            </Txt>
          </Pressable>
        ) : stories.length ? (
          <StoryDeck key={filter} stories={stories} height={292} focus={focus} onFocus={(s) => flyTo(s)} />
        ) : (
          <Txt size={15} color={colors.text2} style={{ paddingHorizontal: 20 }}>
            {t('এই ফিল্টারে কোনো খবর নেই')}
          </Txt>
        )}

        <View style={{ paddingHorizontal: 20, gap: 6 }}>
          <NewsCredit />
          <Txt size={11} color={colors.text4}>
            {t('জেলার সীমানা: geoBoundaries (CC BY 4.0)')} · © MapTiler © OpenStreetMap
          </Txt>
        </View>
      </ScrollView>
    </View>
  );
}
