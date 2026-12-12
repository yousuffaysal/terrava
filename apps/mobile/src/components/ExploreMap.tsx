/**
 * Explore's map mode: the whole screen is a live map (pan, pinch, double-tap)
 * with every place as a red drop pin. Nearby pins merge into a count badge at
 * low zoom; tapping one flies in. Tapping a pin flies to it cinematically and
 * raises a swipeable card strip: swipe to the next place and the camera
 * follows. A corner dropdown switches the map style (streets, satellite,
 * hybrid, trails, topography).
 */
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { ChevronRight, Expand, Layers, LocateFixed, Maximize, X } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, FadeOutDown, useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { useT } from '@/i18n';
import { conditionStatus, distanceKm, photoOf, pick, type Destination } from '@/services/destinations';
import { useMyLocation } from '@/services/location';
import { colors, currentScheme } from '@/theme/tokens';

import { NewsBanner, newsZones, SeverityPill, useNewsRisk } from './news';
import type { NewsSeverity } from '@/services/news';
import { frame, LAYERS, MapCanvas, useMapLayer, type LatLng, type MapHandle, type Marker, type View3 } from './InteractiveMap';
import { Txt } from './Txt';
import { Framed, StatusPill } from './ui';

const KEY = process.env.EXPO_PUBLIC_MAPTILER_KEY;
export const BD = { n: 26.65, s: 20.6, w: 88.0, e: 92.7 };
const CELL = 46; // px: places closer than this merge

// ── Camera helpers ────────────────────────────────────────────

const merc = (lat: number) => {
  const s = Math.sin((lat * Math.PI) / 180);
  return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
};
const unmerc = (y: number) => (180 / Math.PI) * Math.atan(Math.sinh(Math.PI * (1 - 2 * y)));

/** View that fits a box into the part of the screen between `top` and `bottom` insets. */
export function fitBox(b: { n: number; s: number; w: number; e: number }, W: number, H: number, top: number, bottom: number, maxZ = 13): View3 {
  const visH = Math.max(120, H - top - bottom);
  const dx = Math.max((b.e - b.w) / 360, 1e-6);
  const dy = Math.max(merc(b.s) - merc(b.n), 1e-6);
  const z = Math.min(maxZ, Math.log2(Math.min((W * 0.86) / (256 * dx), (visH * 0.86) / (256 * dy))));
  // Centre of the box, then shift so it sits in the middle of the visible band.
  const cy = (merc(b.n) + merc(b.s)) / 2;
  const shift = (top - bottom) / 2 / (256 * 2 ** z);
  return { lat: unmerc(cy - shift), lng: (b.w + b.e) / 2, zoom: z };
}

export const boxOf = (pts: LatLng[]) => ({
  n: Math.max(...pts.map((p) => p.lat)),
  s: Math.min(...pts.map((p) => p.lat)),
  w: Math.min(...pts.map((p) => p.lng)),
  e: Math.max(...pts.map((p) => p.lng)),
});

type Group = { key: string; lat: number; lng: number; items: Destination[]; x: number; y: number };

/** Greedy screen-distance clustering at the settled view; off-screen places are skipped. */
function cluster(places: Destination[], v: View3, w: number, h: number): Group[] {
  if (!w || !h) return [];
  const f = frame(v, w, h);
  const groups: (Group & { sx: number; sy: number })[] = [];
  for (const d of places) {
    const p = f.toXY(d.lat, d.lng);
    if (p.x < -60 || p.x > w + 60 || p.y < -60 || p.y > h + 60) continue;
    let g = null;
    for (const c of groups) {
      if (Math.abs(c.sx - p.x) < CELL && Math.abs(c.sy - p.y) < CELL * 0.8) {
        g = c;
        break;
      }
    }
    if (g) {
      g.items.push(d);
      g.lat += (d.lat - g.lat) / g.items.length;
      g.lng += (d.lng - g.lng) / g.items.length;
    } else groups.push({ key: d.slug, lat: d.lat, lng: d.lng, items: [d], x: p.x, y: p.y, sx: p.x, sy: p.y });
  }
  return groups.map((g) => {
    const p = f.toXY(g.lat, g.lng);
    return { key: g.items.length > 1 ? `c:${g.items.map((i) => i.slug).sort()[0]}:${g.items.length}` : g.items[0].slug, lat: g.lat, lng: g.lng, items: g.items, x: p.x, y: p.y };
  });
}

// ── Pins ──────────────────────────────────────────────────────

/** Pins already dropped once this session don't drop again when clusters regroup. */
const dropped = new Set<string>();

function Drop({ id, delay, children }: { id: string; delay: number; children: ReactNode }) {
  const first = !dropped.has(id);
  const p = useSharedValue(first ? 0 : 1);
  useEffect(() => {
    dropped.add(id);
    if (first) p.set(withDelay(delay, withSpring(1, { damping: 13, stiffness: 170 })));
  }, [id, first, delay, p]);
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, p.get() * 1.6),
    transform: [{ translateY: (1 - p.get()) * -26 }, { scale: 0.6 + 0.4 * p.get() }],
  }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

const RED = '#E5333B';

/** A place: a small red dot in a white ring; its name shows once the map is zoomed in. */
function PlaceDot({ label }: { label?: string }) {
  return (
    <View style={{ width: 18, height: 18 }}>
      <View
        style={{
          width: 18,
          height: 18,
          borderRadius: 9,
          backgroundColor: RED,
          borderWidth: 3,
          borderColor: '#FFFFFF',
          shadowColor: '#000',
          shadowOpacity: 0.35,
          shadowRadius: 4,
          shadowOffset: { width: 0, height: 2 },
          elevation: 3,
        }}
      />
      {label ? (
        <Txt
          size={12}
          weight={700}
          color="#1B1D1F"
          numberOfLines={1}
          style={{ position: 'absolute', left: 22, top: 0, width: 150, lineHeight: 17, textShadowColor: 'rgba(255,255,255,0.95)', textShadowRadius: 4, textShadowOffset: { width: 0, height: 0 } }}
        >
          {label}
        </Txt>
      ) : null}
    </View>
  );
}

/** The chosen place: its photo in a ring, standing on its point, with its name below. */
function PhotoPin({ d, label }: { d: Destination; label: string }) {
  const photo = photoOf(d);
  return (
    <View style={{ width: 150, alignItems: 'center' }}>
      <View
        style={{
          width: 66,
          height: 66,
          borderRadius: 33,
          backgroundColor: '#FFFFFF',
          padding: 3,
          shadowColor: '#000',
          shadowOpacity: 0.35,
          shadowRadius: 10,
          shadowOffset: { width: 0, height: 6 },
          elevation: 6,
        }}
      >
        <View style={{ flex: 1, borderRadius: 30, overflow: 'hidden', backgroundColor: RED }}>
          {photo ? <Image source={photo} style={{ width: '100%', height: '100%' }} contentFit="cover" transition={150} cachePolicy="disk" /> : null}
        </View>
      </View>
      <View style={{ width: 0, height: 0, borderLeftWidth: 7, borderRightWidth: 7, borderTopWidth: 9, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: '#FFFFFF', marginTop: -1 }} />
      <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: RED, borderWidth: 2.5, borderColor: '#FFFFFF', marginTop: 2 }} />
      <Txt
        size={13}
        weight={800}
        color="#1B1D1F"
        numberOfLines={1}
        align="center"
        style={{ marginTop: 3, textShadowColor: 'rgba(255,255,255,0.95)', textShadowRadius: 5, textShadowOffset: { width: 0, height: 0 } }}
      >
        {label}
      </Txt>
    </View>
  );
}
const PHOTO_AY = 66 + 8 + 2 + 6; // photo + pointer + half the dot: the dot's centre sits on the point

/** Several places close together: a red disc with the count, sized by how many. */
function ClusterDot({ n, count }: { n: string; count: number }) {
  const size = Math.round(26 + Math.min(14, Math.log2(count) * 4));
  return (
    <View style={{ width: size + 14, height: size + 14, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute', width: size + 14, height: size + 14, borderRadius: (size + 14) / 2, backgroundColor: RED, opacity: 0.16 }} />
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: RED,
          borderWidth: 2.5,
          borderColor: '#FFFFFF',
          alignItems: 'center',
          justifyContent: 'center',
          shadowColor: '#000',
          shadowOpacity: 0.3,
          shadowRadius: 5,
          shadowOffset: { width: 0, height: 3 },
          elevation: 4,
        }}
      >
        <Txt size={size > 40 ? 15 : 13.5} weight={800} color="#FFFFFF" style={{ lineHeight: 18 }}>
          {n}
        </Txt>
      </View>
    </View>
  );
}
const clusterSize = (count: number) => Math.round(26 + Math.min(14, Math.log2(count) * 4)) + 14;

// ── Controls ──────────────────────────────────────────────────

function Round({ children, label, onPress, on }: { children: ReactNode; label: string; onPress: () => void; on?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      style={({ pressed }) => ({
        width: 48,
        height: 48,
        borderRadius: 16,
        backgroundColor: on ? colors.ink : colors.surface,
        borderWidth: 2,
        borderBottomWidth: 4,
        borderColor: on ? '#000' : colors.outline,
        alignItems: 'center',
        justifyContent: 'center',
        transform: [{ scale: pressed ? 0.93 : 1 }],
      })}
    >
      {children}
    </Pressable>
  );
}

/** Dropdown of map styles, each with a live preview tile of Dhaka. */
function LayerMenu({ onClose }: { onClose: () => void }) {
  const { t } = useT();
  const { layer, set } = useMapLayer();
  return (
    <Animated.View
      entering={FadeInDown.duration(220)}
      exiting={FadeOut.duration(150)}
      style={{
        position: 'absolute',
        right: 0,
        top: 56,
        width: 214,
        padding: 8,
        gap: 4,
        borderRadius: 20,
        backgroundColor: colors.surface,
        borderWidth: 2,
        borderBottomWidth: 4,
        borderColor: colors.outline,
        shadowColor: '#000',
        shadowOpacity: 0.2,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 8 },
        elevation: 8,
      }}
    >
      {LAYERS.map((l) => {
        const on = l.key === layer;
        const style = l.style === 'streets-v2' && currentScheme() === 'dark' ? 'streets-v2-dark' : l.style;
        return (
          <Pressable
            key={l.key}
            onPress={() => {
              set(l.key);
              onClose();
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              padding: 6,
              borderRadius: 14,
              backgroundColor: on ? colors.limeTint : pressed ? colors.cream : 'transparent',
            })}
          >
            <Image
              source={{ uri: `https://api.maptiler.com/maps/${style}/256/9/384/221@2x.${l.ext}?key=${KEY}` }}
              style={{ width: 40, height: 40, borderRadius: 10, borderWidth: on ? 2 : 0, borderColor: colors.ink }}
              cachePolicy="disk"
            />
            <Txt size={15} weight={on ? 800 : 600} style={{ flex: 1 }}>
              {t(l.label)}
            </Txt>
          </Pressable>
        );
      })}
    </Animated.View>
  );
}

// ── Place cards ───────────────────────────────────────────────

function PlaceCard({ d, km, width, height, compact, risk }: { d: Destination; km: number | null; width: number; height: number; compact?: boolean; risk?: NewsSeverity }) {
  const { t, n, lang } = useT();
  const photo = photoOf(d);
  const meta = [d.region ? pick(d.region, lang) : null, km != null ? `${n(km)} ${t('কিমি')}` : null].filter(Boolean).join(' · ');
  return (
    <Pressable onPress={() => router.push(`/destination/${d.slug}`)} accessibilityRole="button" accessibilityLabel={pick(d.name, lang)} style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.985 : 1 }] })}>
      <Framed radius={24} depth={4} style={{ width }} faceStyle={{ height: height - 8, flexDirection: 'row' }}>
        <View style={{ width: compact ? 92 : 124, backgroundColor: colors.cream }}>
          {photo ? <Image source={photo} style={{ width: '100%', height: '100%' }} contentFit="cover" transition={200} cachePolicy="disk" /> : null}
        </View>
        <View style={{ flex: 1, paddingHorizontal: 13, paddingVertical: compact ? 9 : 12, gap: 2, justifyContent: compact ? 'center' : 'flex-start' }}>
          <Txt size={compact ? 16.5 : 18} weight={800} numberOfLines={1}>
            {pick(d.name, lang)}
          </Txt>
          {meta ? (
            <Txt size={12.5} color={colors.text3} numberOfLines={1}>
              {meta}
            </Txt>
          ) : null}
          {!compact ? (
            <Txt size={13.5} color={colors.text2} numberOfLines={2} style={{ marginTop: 3 }}>
              {pick(d.short, lang)}
            </Txt>
          ) : null}
          <View style={{ flex: compact ? 0 : 1 }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: compact ? 6 : 0 }}>
            <View style={{ flex: 1, overflow: 'hidden' }}>
              {risk ? <SeverityPill s={risk} /> : <StatusPill status={conditionStatus(d.condition.level)} label={pick(d.condition.label, lang)} />}
            </View>
            <ChevronRight size={18} color={colors.text} strokeWidth={2.6} />
          </View>
        </View>
      </Framed>
    </Pressable>
  );
}

// ── The map ───────────────────────────────────────────────────

/**
 * Inline (top of the Explore page, header floating over it, list below) or full screen (a modal,
 * opened from the expand button). Both share the same camera behaviour, pins and cards.
 */
export function ExploreMap({
  places,
  height,
  header,
  headerH = 0,
  full = false,
  onExpand,
  onClose,
  onInteract,
}: {
  places: Destination[];
  height: number;
  /** Inline only: the floating Explore header (title, search, tabs). */
  header?: ReactNode;
  /** Inline only: bottom of the floating header, from the top of the map. */
  headerH?: number;
  full?: boolean;
  onExpand?: () => void;
  onClose?: () => void;
  /** A finger is moving the map: the page should stop scrolling meanwhile. */
  onInteract?: (active: boolean) => void;
}) {
  const { t, n, lang } = useT();
  const insets = useSafeAreaInsets();
  const { width: W } = useWindowDimensions();
  const me = useMyLocation();
  const map = useRef<MapHandle>(null);
  const strip = useRef<ScrollViewInstance>(null);
  const H = height;
  const topInset = full ? insets.top + 76 : headerH;
  const CARD_BOTTOM = full ? insets.bottom + 20 : 46;
  const CARD_H = full ? 156 : 104;
  const bottomInset = CARD_BOTTOM + 20;
  const cardW = W - 48;

  const [start] = useState(() => fitBox(BD, W, H, topInset, bottomInset));
  const [cam, setCam] = useState<{ v: View3; w: number; h: number }>({ v: start, w: 0, h: 0 });
  const [anchor, setAnchor] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);

  const { risk } = useNewsRisk();
  const groups = useMemo(() => cluster(places, cam.v, cam.w, cam.h), [places, cam]);

  // Fit the camera to the results when the filter/search changes.
  const resultsKey = places.map((p) => p.slug).join(',');
  const [lastKey, setLastKey] = useState(resultsKey);
  if (lastKey !== resultsKey) {
    setLastKey(resultsKey);
    setAnchor(null);
    setSelected(null);
  }
  const target = useMemo(
    () => (places.length === 0 ? null : places.length === 1 ? { lat: places[0].lat, lng: places[0].lng, zoom: 12 } : fitBox(boxOf(places), W, H, topInset, bottomInset, 12)),
    // Refit only when the result set changes, not when the header re-measures.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lastKey],
  );
  const firstFit = useRef(true);
  useEffect(() => {
    if (firstFit.current) {
      firstFit.current = false;
      return;
    }
    if (target) map.current?.flyTo(target, target.zoom);
  }, [target]);

  // The card strip: the tapped place, then its nearest neighbours among the results.
  const strip_ = useMemo(() => {
    const a = places.find((p) => p.slug === anchor);
    if (!a) return [];
    return [a, ...places.filter((p) => p.slug !== a.slug).sort((x, y) => distanceKm(a, x) - distanceKm(a, y)).slice(0, 11)];
  }, [anchor, places]);

  /** Fly so the place sits in the open band between the header and the card. */
  const flyToPlace = (d: Destination, zoom?: number) => {
    const z = Math.max(zoom ?? 13, 13);
    const shift = (topInset + 60 - (CARD_BOTTOM + CARD_H)) / 2 / (256 * 2 ** z);
    map.current?.flyTo({ lat: unmerc(merc(d.lat) - shift), lng: d.lng }, z);
  };

  const openPlace = (d: Destination) => {
    setAnchor(d.slug);
    setSelected(d.slug);
    setMenu(false);
    strip.current?.scrollTo({ x: 0, animated: false });
    flyToPlace(d, cam.v.zoom);
  };

  const onTap = (x: number, y: number) => {
    if (menu) return setMenu(false);
    let best: Group | null = null;
    let bestD = Infinity;
    for (const g of groups) {
      const sel = g.items.length === 1 && g.items[0].slug === selected;
      // The selected place's photo stands above its point, and is a bigger target.
      const d = Math.hypot(x - g.x, y - (sel ? g.y - 44 : g.y));
      if (d < (sel ? 44 : 26) && d < bestD) {
        bestD = d;
        best = g;
      }
    }
    if (!best) {
      setAnchor(null);
      setSelected(null);
      return;
    }
    if (best.items.length === 1) {
      if (best.items[0].slug === selected) return router.push(`/destination/${best.items[0].slug}`);
      return openPlace(best.items[0]);
    }
    // A group: fly in until it opens up.
    const b = boxOf(best.items);
    const v = fitBox({ n: b.n + 0.01, s: b.s - 0.01, w: b.w - 0.01, e: b.e + 0.01 }, W, H, topInset, bottomInset, 15);
    map.current?.flyTo(v, Math.max(v.zoom, cam.v.zoom + 1.2));
  };

  const onStripEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / (cardW + 12));
    const d = strip_[i];
    if (d && d.slug !== selected) {
      setSelected(d.slug);
      flyToPlace(d, cam.v.zoom);
    }
  };

  const showNames = cam.v.zoom >= 9.5;
  const markers: Marker[] = groups.map((g, i) => {
    const one = g.items.length === 1;
    const d = g.items[0];
    const sel = one && d.slug === selected;
    const size = clusterSize(g.items.length);
    return {
      key: sel ? `sel:${d.slug}` : g.key,
      lat: g.lat,
      lng: g.lng,
      ax: sel ? 75 : one ? 9 : size / 2,
      ay: sel ? PHOTO_AY : one ? 9 : size / 2,
      node: (
        <Drop id={sel ? `sel:${d.slug}` : g.key} delay={sel ? 0 : Math.min(i, 40) * 14}>
          {sel ? <PhotoPin d={d} label={pick(d.name, lang)} /> : one ? <PlaceDot label={showNames ? pick(d.name, lang) : undefined} /> : <ClusterDot n={n(g.items.length)} count={g.items.length} />}
        </Drop>
      ),
    };
  });
  // The selected place draws last, above its neighbours.
  markers.sort((a, b) => Number(a.key.startsWith('sel:')) - Number(b.key.startsWith('sel:')));

  const controlsTop = full ? insets.top + 76 : headerH + 12;

  return (
    <View style={{ height, backgroundColor: colors.paper, overflow: 'hidden' }}>
      <MapCanvas
        ref={map}
        center={start}
        zoom={start.zoom}
        markers={markers}
        oneFinger
        onSingleTap={onTap}
        onInteract={onInteract}
        onViewChange={(v, sz) => setCam({ v, w: sz.w, h: sz.h })}
        underlay={newsZones(risk, cam.w || W, cam.h || H)}
      />

      {/* Paper fade behind the floating header, and (inline) into the page below */}
      <Svg pointerEvents="none" width="100%" height={H} style={{ position: 'absolute', left: 0, top: 0 }} preserveAspectRatio="none" viewBox={`0 0 10 ${H}`}>
        <Defs>
          <LinearGradient id={full ? 'exploreFull' : 'exploreInline'} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.paper} stopOpacity={full ? 0.85 : 0.96} />
            <Stop offset={String(((full ? insets.top + 40 : headerH * 0.6) / H).toFixed(3))} stopColor={colors.paper} stopOpacity={full ? 0.4 : 0.72} />
            <Stop offset={String(((full ? insets.top + 90 : headerH + 30) / H).toFixed(3))} stopColor={colors.paper} stopOpacity={0} />
            <Stop offset={full ? '1' : String(((H - 46) / H).toFixed(3))} stopColor={colors.paper} stopOpacity={0} />
            <Stop offset="1" stopColor={colors.paper} stopOpacity={full ? 0 : 1} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="10" height={H} fill={`url(#${full ? 'exploreFull' : 'exploreInline'})`} />
      </Svg>

      {full ? (
        <View style={{ position: 'absolute', left: 20, right: 20, top: insets.top + 12, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Round label={t('বন্ধ করুন')} onPress={() => onClose?.()}>
            <X size={22} color={colors.text} strokeWidth={2.5} />
          </Round>
          <Txt size={22} weight={800} style={{ flex: 1 }} numberOfLines={1}>
            {t('মানচিত্র')}
          </Txt>
          <NewsBanner />
        </View>
      ) : (
        <View style={{ position: 'absolute', left: 0, right: 0, top: insets.top + 16 }} pointerEvents="box-none">
          {header}
        </View>
      )}

      {!full && !menu ? (
        <View style={{ position: 'absolute', left: 20, top: headerH + 16 }} pointerEvents="box-none">
          <NewsBanner />
        </View>
      ) : null}

      {/* Corner controls: map style dropdown, full screen, my location, whole country */}
      <View style={{ position: 'absolute', right: 20, top: controlsTop, alignItems: 'flex-end', gap: 10, zIndex: 3 }} pointerEvents="box-none">
        <View>
          <Round label={t('ম্যাপের ধরন')} onPress={() => setMenu((m) => !m)} on={menu}>
            <Layers size={21} color={menu ? colors.lime : colors.text} strokeWidth={2.4} />
          </Round>
          {menu ? <LayerMenu onClose={() => setMenu(false)} /> : null}
        </View>
        {!menu ? (
          <>
            {!full && onExpand ? (
              <Round label={t('পুরো স্ক্রিনে ম্যাপ')} onPress={onExpand}>
                <Expand size={20} color={colors.text} strokeWidth={2.4} />
              </Round>
            ) : null}
            {full && me.status === 'granted' ? (
              <Round label={t('আমার অবস্থান')} onPress={() => map.current?.flyTo(me.coords, 12)}>
                <LocateFixed size={21} color={colors.text} strokeWidth={2.4} />
              </Round>
            ) : null}
            {full ? (
              <Round
                label={t('পুরো বাংলাদেশ')}
                onPress={() => {
                  setAnchor(null);
                  setSelected(null);
                  const v = fitBox(BD, W, H, topInset, bottomInset);
                  map.current?.flyTo(v, v.zoom);
                }}
              >
                <Maximize size={20} color={colors.text} strokeWidth={2.4} />
              </Round>
            ) : null}
          </>
        ) : null}
      </View>

      {strip_.length ? (
        <Animated.View entering={FadeInDown.duration(320)} exiting={FadeOutDown.duration(200)} style={{ position: 'absolute', left: 0, right: 0, bottom: CARD_BOTTOM }}>
          <ScrollView
            ref={strip}
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToInterval={cardW + 12}
            decelerationRate="fast"
            contentContainerStyle={{ paddingHorizontal: 24, gap: 12 }}
            onMomentumScrollEnd={onStripEnd}
          >
            {strip_.map((d) => (
              <PlaceCard
                key={d.slug}
                d={d}
                width={cardW}
                height={CARD_H}
                compact={!full}
                risk={d.districtSlug ? risk.get(d.districtSlug) : undefined}
                km={me.status === 'granted' ? distanceKm(me.coords, d) : null}
              />
            ))}
          </ScrollView>
        </Animated.View>
      ) : (
        <Animated.View
          entering={FadeIn.duration(300)}
          exiting={FadeOut.duration(150)}
          pointerEvents="none"
          style={{ position: 'absolute', alignSelf: 'center', bottom: CARD_BOTTOM + 4, backgroundColor: 'rgba(20,21,24,0.72)', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 6 }}
        >
          <Txt size={12.5} weight={600} color={colors.white}>
            {`${n(places.length)} ${t('টি জায়গা')} · ${t('লাল বিন্দুতে ট্যাপ করুন')}`}
          </Txt>
        </Animated.View>
      )}

      <Txt font="label" size={8.5} color={colors.text3} style={{ position: 'absolute', right: 10, bottom: full ? insets.bottom + 2 : 30, lineHeight: 12 }}>
        © MapTiler © OpenStreetMap
      </Txt>
    </View>
  );
}

/** Explore's map in a full-screen sheet. */
export function FullExploreMap({ places, onClose }: { places: Destination[]; onClose: () => void }) {
  const { height } = useWindowDimensions();
  return (
    <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose} statusBarTranslucent>
      <ExploreMap places={places} height={height} full onClose={onClose} />
    </Modal>
  );
}
