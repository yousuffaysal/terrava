/**
 * Pan / pinch / double-tap map built on MapTiler raster tiles (OpenStreetMap
 * data), so it works in Expo Go and on web without react-native-maps.
 *
 * How it moves: the committed view is {lat, lng, zoom} (fractional zoom) in
 * React state. Tiles are drawn for floor(zoom), each scaled by 2^(zoom-floor).
 * While a gesture runs, only three shared values change on the UI thread: an
 * affine transform p' = p·scale + offset applied to the tile layer (and used to
 * move the pins, which never scale). When the last gesture ends the transform
 * is folded back into {lat, lng, zoom} on the JS thread and the tiles re-render.
 *
 * Inline vs full screen: inside the destination page's vertical ScrollView the
 * map only reacts to TWO fingers (pan + pinch) and double-tap, so a normal
 * one-finger drag still scrolls the page; a single tap opens the full-screen
 * map, where one finger pans. While two fingers are on the inline map the page
 * scroll is switched off (onInteract) so the two don't fight.
 */
import { Image } from 'expo-image';
import { ChevronLeft, Crosshair, Expand, Layers, LocateFixed, Minus, Mountain, Navigation, Plus } from 'lucide-react-native';
import { useImperativeHandle, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { Modal, Pressable, ScrollView, View, type LayoutChangeEvent } from 'react-native';
import {
  GestureDetector,
  GestureHandlerRootView,
  useExclusiveGestures,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
  useTapGesture,
} from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { create } from 'zustand';

import { useT } from '@/i18n';
import { useMyLocation } from '@/services/location';
import { colors, currentScheme, themed } from '@/theme/tokens';

import { Txt } from './Txt';

const KEY = process.env.EXPO_PUBLIC_MAPTILER_KEY;
export const interactiveMapConfigured = Boolean(KEY && !KEY.startsWith('YOUR'));

const TILE = 256;
const MIN_Z = 3;
const MAX_Z = 18;
/** Extra pixels of tiles drawn outside the view so a pan doesn't show blank edges. */
const OVERSCAN = 256;

export type MapLayer = 'streets' | 'satellite' | 'hybrid' | 'outdoor' | 'topo';

/** MapTiler raster styles (all checked to serve 256px @2x tiles). */
export const LAYERS: { key: MapLayer; style: string; ext: 'png' | 'jpg'; label: string }[] = [
  { key: 'streets', style: 'streets-v2', ext: 'png', label: 'সাধারণ' },
  { key: 'satellite', style: 'satellite', ext: 'jpg', label: 'স্যাটেলাইট' },
  { key: 'hybrid', style: 'hybrid', ext: 'jpg', label: 'হাইব্রিড' },
  { key: 'outdoor', style: 'outdoor-v2', ext: 'png', label: 'পাহাড় ও ট্রেইল' },
  { key: 'topo', style: 'topo-v2', ext: 'png', label: 'টপোগ্রাফি' },
];

/** The chosen layer is shared by the inline and full-screen maps for the session. */
export const useMapLayer = create<{ layer: MapLayer; set: (l: MapLayer) => void }>((set) => ({ layer: 'streets', set: (layer) => set({ layer }) }));

export type LatLng = { lat: number; lng: number };
export type View3 = LatLng & { zoom: number };

function project(lat: number, lng: number, z: number) {
  const s = TILE * 2 ** z;
  const sin = Math.min(Math.max(Math.sin((lat * Math.PI) / 180), -0.9999), 0.9999);
  return { x: ((lng + 180) / 360) * s, y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * s };
}

function unproject(x: number, y: number, z: number): LatLng {
  const s = TILE * 2 ** z;
  const n = Math.PI - (2 * Math.PI * y) / s;
  return { lat: (180 / Math.PI) * Math.atan(Math.sinh(n)), lng: (x / s) * 360 - 180 };
}

const clampZ = (z: number) => Math.min(MAX_Z, Math.max(MIN_Z, z));

/** Screen geometry of a committed view: where world pixels land on screen. */
export function frame(v: View3, w: number, h: number) {
  const z = Math.floor(v.zoom);
  const s = 2 ** (v.zoom - z);
  const c = project(v.lat, v.lng, z);
  const left = c.x * s - w / 2;
  const top = c.y * s - h / 2;
  return {
    toXY: (lat: number, lng: number) => {
      const q = project(lat, lng, z);
      return { x: q.x * s - left, y: q.y * s - top };
    },
    fromXY: (x: number, y: number) => unproject((left + x) / s, (top + y) / s, z),
  };
}

export type Marker = { key: string; lat: number; lng: number; node: ReactNode; ax: number; ay: number };

export type MapHandle = {
  zoomBy: (k: number) => void;
  /** Cinematic flight: eases out to see both ends, glides over, settles in. `instant` jumps. */
  flyTo: (p: LatLng, zoom?: number, opts?: { instant?: boolean }) => void;
};

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export function MapCanvas({
  center,
  zoom = 11,
  markers = [],
  oneFinger = false,
  onSingleTap,
  onInteract,
  onViewChange,
  underlay,
  tiles: tileOverride,
  ref,
}: {
  center: LatLng;
  zoom?: number;
  markers?: Marker[];
  /** true: one finger pans (full screen). false: two fingers needed (inline in a scroll view). */
  oneFinger?: boolean;
  /** Single tap with its point on the map view (pins are hit-tested by the caller). */
  onSingleTap?: (x: number, y: number) => void;
  /** The settled view after a gesture or flight (not every animation frame). */
  onViewChange?: (v: View3, size: { w: number; h: number }) => void;
  /** A fixed MapTiler style for this map (ignores the shared layer choice), e.g. a muted backdrop. */
  tiles?: { style: string; ext: 'png' | 'jpg' };
  /** Drawn on the tile layer (moves and scales with it), e.g. shaded areas; gets the committed projector. */
  underlay?: (toXY: (lat: number, lng: number) => { x: number; y: number }) => ReactNode;
  /** Called with true while a finger is moving the map (to pause a parent scroll view). */
  onInteract?: (active: boolean) => void;
  ref?: Ref<MapHandle>;
}) {
  const layer = useMapLayer((s) => s.layer);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [view, setView] = useState<View3>({ ...center, zoom: clampZ(zoom) });

  // Live gesture transform: p' = p * sc + (ox, oy).
  const ox = useSharedValue(0);
  const oy = useSharedValue(0);
  const sc = useSharedValue(1);
  const zoomSV = useSharedValue(view.zoom);
  const active = useSharedValue(0);
  const prevPinch = useSharedValue(1);

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    const next = { w: Math.round(width), h: Math.round(height) };
    setSize(next);
    onViewChange?.(viewRef.current, next);
  };

  const viewRef = useRef(view);
  const sizeRef = useRef(size);
  useLayoutEffect(() => {
    viewRef.current = view;
    sizeRef.current = size;
  }, [view, size]);

  /** Fold the live transform into {lat, lng, zoom}. Runs on the JS thread. */
  const commit = (x: number, y: number, s: number) => {
    const { w, h } = sizeRef.current;
    const v = viewRef.current;
    if (!w || !h) return;
    const p = frame(v, w, h).fromXY((w / 2 - x) / s, (h / 2 - y) / s);
    const next = { lat: Math.max(-85, Math.min(85, p.lat)), lng: p.lng, zoom: clampZ(v.zoom + Math.log2(s)) };
    cancelFlight();
    setView(next);
    onViewChange?.(next, sizeRef.current);
  };

  // Flight runs on the JS thread, re-rendering tiles per frame at fractional zoom.
  const flight = useRef<number | null>(null);
  const cancelFlight = () => {
    if (flight.current != null) cancelAnimationFrame(flight.current);
    flight.current = null;
  };
  const fly = (p: LatLng, zTarget: number | undefined, instant?: boolean) => {
    cancelFlight();
    const v0 = viewRef.current;
    const z1 = clampZ(zTarget ?? v0.zoom);
    const { w, h } = sizeRef.current;
    if (instant || !w || !h) {
      const next = { ...p, zoom: z1 };
      setView(next);
      onViewChange?.(next, sizeRef.current);
      return;
    }
    const a = project(v0.lat, v0.lng, 0);
    const b = project(p.lat, p.lng, 0);
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    // Zoom out far enough that both ends fit on screen at the top of the arc.
    const zFit = d > 0 ? Math.log2((Math.min(w, h) * 0.8) / d) : z1;
    const dip = Math.max(0, Math.min(v0.zoom, z1) - zFit);
    const span = Math.abs(z1 - v0.zoom) + dip * 2;
    const ms = Math.min(2600, Math.max(900, 700 + span * 230));
    const t0 = Date.now();
    const step = () => {
      const t = Math.min(1, (Date.now() - t0) / ms);
      const e = ease(t);
      // Position moves mostly while high up, so the ground doesn't streak past.
      const pe = ease(Math.min(1, Math.max(0, (t - 0.12) / 0.7)));
      const x = a.x + (b.x - a.x) * pe;
      const y = a.y + (b.y - a.y) * pe;
      const ll = unproject(x, y, 0);
      const zoom = clampZ(v0.zoom + (z1 - v0.zoom) * e - dip * Math.sin(Math.PI * t));
      const next = { lat: ll.lat, lng: ll.lng, zoom };
      viewRef.current = next;
      setView(next);
      if (t < 1) flight.current = requestAnimationFrame(step);
      else {
        flight.current = null;
        onViewChange?.(next, sizeRef.current);
      }
    };
    flight.current = requestAnimationFrame(step);
  };

  // New tiles are on screen: drop the transform (layout effect = same paint as far as possible).
  useLayoutEffect(() => {
    ox.set(0);
    oy.set(0);
    sc.set(1);
    zoomSV.set(view.zoom);
  }, [view, ox, oy, sc, zoomSV]);

  const setInteract = (on: boolean) => onInteract?.(on);

  const animateTo = (k: number, fx: number, fy: number) => {
    const target = Math.min(2 ** (MAX_Z - viewRef.current.zoom), Math.max(2 ** (MIN_Z - viewRef.current.zoom), sc.get() * k));
    const kk = target / sc.get();
    const tx = (ox.get() - fx) * kk + fx;
    const ty = (oy.get() - fy) * kk + fy;
    ox.set(withTiming(tx, { duration: 260 }));
    oy.set(withTiming(ty, { duration: 260 }));
    sc.set(
      withTiming(target, { duration: 260 }, (done) => {
        'worklet';
        if (done) scheduleOnRN(commit, tx, ty, target);
      }),
    );
  };

  useImperativeHandle(ref, () => ({
    zoomBy: (k: number) => animateTo(k, sizeRef.current.w / 2, sizeRef.current.h / 2),
    flyTo: (p: LatLng, z?: number, opts?: { instant?: boolean }) => fly(p, z, opts?.instant),
  }));

  const pan = usePanGesture({
    minPointers: oneFinger ? 1 : 2,
    onTouchesDown: (e) => {
      'worklet';
      if (oneFinger || e.numberOfTouches >= 2) scheduleOnRN(setInteract, true);
    },
    onActivate: () => {
      'worklet';
      if (active.get() === 0) scheduleOnRN(cancelFlight);
      active.set(active.get() + 1);
    },
    onUpdate: (e) => {
      'worklet';
      ox.set(ox.get() + e.changeX);
      oy.set(oy.get() + e.changeY);
    },
    onDeactivate: () => {
      'worklet';
      active.set(active.get() - 1);
      if (active.get() === 0) scheduleOnRN(commit, ox.get(), oy.get(), sc.get());
    },
    onFinalize: () => {
      'worklet';
      scheduleOnRN(setInteract, false);
    },
  });

  const pinch = usePinchGesture({
    onActivate: () => {
      'worklet';
      if (active.get() === 0) scheduleOnRN(cancelFlight);
      active.set(active.get() + 1);
      prevPinch.set(1);
    },
    onUpdate: (e) => {
      'worklet';
      const minS = Math.pow(2, MIN_Z - zoomSV.get());
      const maxS = Math.pow(2, MAX_Z - zoomSV.get());
      const next = Math.min(maxS, Math.max(minS, sc.get() * (e.scale / prevPinch.get())));
      const k = next / sc.get();
      prevPinch.set(e.scale);
      ox.set((ox.get() - e.focalX) * k + e.focalX);
      oy.set((oy.get() - e.focalY) * k + e.focalY);
      sc.set(next);
    },
    onDeactivate: () => {
      'worklet';
      active.set(active.get() - 1);
      if (active.get() === 0) scheduleOnRN(commit, ox.get(), oy.get(), sc.get());
    },
  });

  const doubleTap = useTapGesture({
    numberOfTaps: 2,
    onActivate: (e) => {
      'worklet';
      const target = Math.min(Math.pow(2, MAX_Z - zoomSV.get()), sc.get() * 2);
      const k = target / sc.get();
      const tx = (ox.get() - e.x) * k + e.x;
      const ty = (oy.get() - e.y) * k + e.y;
      ox.set(withTiming(tx, { duration: 260 }));
      oy.set(withTiming(ty, { duration: 260 }));
      sc.set(
        withTiming(target, { duration: 260 }, (done) => {
          'worklet';
          if (done) scheduleOnRN(commit, tx, ty, target);
        }),
      );
    },
  });

  const singleTap = useTapGesture({
    enabled: !!onSingleTap,
    onActivate: (e) => {
      'worklet';
      if (onSingleTap) scheduleOnRN(onSingleTap, e.x, e.y);
    },
  });

  const taps = useExclusiveGestures(doubleTap, singleTap);
  const gesture = useSimultaneousGestures(pan, pinch, taps);

  const layerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: ox.get() }, { translateY: oy.get() }, { scale: sc.get() }],
  }));

  const { w, h } = size;
  let tiles: ReactNode[] = [];
  let pins: ReactNode[] = [];
  let under: ReactNode = null;
  if (w && h && interactiveMapConfigured) {
    const L = tileOverride ? { key: tileOverride.style, ...tileOverride } : (LAYERS.find((l) => l.key === layer) ?? LAYERS[0]);
    const draw = (zt: number, prefix: string) => {
      const out: ReactNode[] = [];
      if (zt < 0) return out;
      const s = 2 ** (view.zoom - zt);
      const ts = TILE * s;
      const c = project(view.lat, view.lng, zt);
      const left = c.x * s - w / 2;
      const top = c.y * s - h / 2;
      const n = 2 ** zt;
      for (let tx = Math.floor((left - OVERSCAN) / ts); tx <= Math.floor((left + w + OVERSCAN) / ts); tx++) {
        for (let ty = Math.floor((top - OVERSCAN) / ts); ty <= Math.floor((top + h + OVERSCAN) / ts); ty++) {
          if (ty < 0 || ty >= n) continue;
          const wx = ((tx % n) + n) % n;
          out.push(
            <Image
              key={`${prefix}${L.key}-${zt}-${tx}-${ty}`}
              source={{ uri: `https://api.maptiler.com/maps/${L.style === 'streets-v2' && currentScheme() === 'dark' ? 'streets-v2-dark' : L.style}/256/${zt}/${wx}/${ty}@2x.${L.ext}?key=${KEY}` }}
              style={{ position: 'absolute', left: tx * ts - left, top: ty * ts - top, width: ts + 0.5, height: ts + 0.5 }}
              cachePolicy="disk"
              transition={prefix ? 0 : 180}
            />,
          );
        }
      }
      return out;
    };
    const z = Math.floor(view.zoom);
    // A lower-resolution layer underneath (usually cached) hides gaps while new tiles load.
    tiles = [...draw(z - 1, 'b'), ...draw(z, '')];
    const f = frame(view, w, h);
    under = underlay ? underlay(f.toXY) : null;
    pins = markers.map((m) => {
      const p = f.toXY(m.lat, m.lng);
      return <Pin key={m.key} x={p.x - m.ax} y={p.y - m.ay} ax={m.ax} ay={m.ay} ox={ox} oy={oy} sc={sc} node={m.node} />;
    });
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <GestureDetector gesture={gesture}>
        <View onLayout={onLayout} style={{ flex: 1, overflow: 'hidden', backgroundColor: themed('#DCE4D2', '#1F3A30') }} collapsable={false}>
          <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: w, height: h, transformOrigin: 'top left' }, layerStyle]}>
            {tiles}
            {under}
          </Animated.View>
          {pins}
        </View>
      </GestureDetector>
    </GestureHandlerRootView>
  );
}

/** A marker that follows the live transform but keeps its own size. */
function Pin({
  x,
  y,
  ax,
  ay,
  ox,
  oy,
  sc,
  node,
}: {
  x: number;
  y: number;
  ax: number;
  ay: number;
  ox: SharedValue<number>;
  oy: SharedValue<number>;
  sc: SharedValue<number>;
  node: ReactNode;
}) {
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: (x + ax) * sc.get() + ox.get() - ax }, { translateY: (y + ay) * sc.get() + oy.get() - ay }],
  }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0 }, style]}>
      {node}
    </Animated.View>
  );
}

// ── Markers ───────────────────────────────────────────────────

export function placeMarker(key: string, lat: number, lng: number): Marker {
  return {
    key,
    lat,
    lng,
    ax: 22,
    ay: 54,
    node: (
      <View style={{ width: 44, alignItems: 'center' }}>
        <View
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            backgroundColor: colors.teal,
            borderWidth: 3,
            borderColor: colors.white,
            alignItems: 'center',
            justifyContent: 'center',
            shadowColor: '#000',
            shadowOpacity: 0.25,
            shadowRadius: 10,
            shadowOffset: { width: 0, height: 5 },
            elevation: 5,
          }}
        >
          <Mountain size={21} color={colors.limeBright} />
        </View>
        <View style={{ width: 3, height: 10, backgroundColor: colors.surface }} />
      </View>
    ),
  };
}

export function meMarker(lat: number, lng: number): Marker {
  return {
    key: 'me',
    lat,
    lng,
    ax: 14,
    ay: 14,
    node: (
      <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(31,95,139,0.22)', alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: '#1F7BD8', borderWidth: 3, borderColor: colors.white }} />
      </View>
    ),
  };
}

// ── Controls ──────────────────────────────────────────────────

function RoundBtn({ icon: Icon, label, onPress, dark }: { icon: typeof Plus; label: string; onPress: () => void; dark?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      style={({ pressed }) => ({
        width: 46,
        height: 46,
        borderRadius: 23,
        backgroundColor: dark ? colors.ink : colors.surface,
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#000',
        shadowOpacity: 0.18,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 4 },
        elevation: 4,
        transform: [{ scale: pressed ? 0.92 : 1 }],
      })}
    >
      <Icon size={21} color={dark ? colors.lime : colors.text} strokeWidth={2.3} />
    </Pressable>
  );
}

/** Horizontal chips: Standard · Satellite · Hybrid · Trails · Topo. */
export function LayerChips({ style }: { style?: object }) {
  const { t } = useT();
  const { layer, set } = useMapLayer();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={style} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
      {LAYERS.map((l) => {
        const on = l.key === layer;
        return (
          <Pressable
            key={l.key}
            onPress={() => set(l.key)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={({ pressed }) => ({
              height: 38,
              paddingHorizontal: 14,
              borderRadius: 19,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              backgroundColor: on ? colors.ink : 'rgba(255,255,255,0.94)',
              shadowColor: '#000',
              shadowOpacity: 0.14,
              shadowRadius: 8,
              shadowOffset: { width: 0, height: 3 },
              elevation: 3,
              transform: [{ scale: pressed ? 0.95 : 1 }],
            })}
          >
            {on ? <Layers size={15} color={colors.lime} strokeWidth={2.4} /> : null}
            <Txt size={14} weight={700} color={on ? colors.lime : colors.text}>
              {t(l.label)}
            </Txt>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

function Attribution({ style }: { style?: object }) {
  return (
    <View style={[{ position: 'absolute', backgroundColor: 'rgba(255,255,255,0.8)', paddingHorizontal: 6, paddingVertical: 1, borderRadius: 6 }, style]} pointerEvents="none">
      <Txt font="label" size={9} color={colors.text2} style={{ lineHeight: 12 }}>
        © MapTiler © OpenStreetMap
      </Txt>
    </View>
  );
}

// ── Destination page section + full-screen map ───────────────

/**
 * Full-bleed map at the bottom of a place page, fading into the paper
 * background at its top edge. Two fingers move it; a tap opens it full screen.
 */
export function PlaceMapSection({
  lat,
  lng,
  name,
  height,
  bottomInset = 0,
  onDirections,
  onInteract,
}: {
  lat: number;
  lng: number;
  name: string;
  height: number;
  /** Space covered by floating UI at the bottom (keeps attribution visible). */
  bottomInset?: number;
  onDirections: () => void;
  onInteract?: (active: boolean) => void;
}) {
  const { t } = useT();
  const me = useMyLocation();
  const [full, setFull] = useState(false);
  const markers = [placeMarker('place', lat, lng), ...(me.status === 'granted' ? [meMarker(me.coords.lat, me.coords.lng)] : [])];
  const FADE = 90;

  return (
    <View style={{ height }}>
      <MapCanvas center={{ lat, lng }} zoom={11} markers={markers} onSingleTap={() => setFull(true)} onInteract={onInteract} />
      {/* Soft blend from the page into the map */}
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: FADE }}>
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id="mapfade" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.paper} stopOpacity={1} />
              <Stop offset="0.45" stopColor={colors.paper} stopOpacity={0.7} />
              <Stop offset="1" stopColor={colors.paper} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#mapfade)" />
        </Svg>
      </View>
      <LayerChips style={{ position: 'absolute', top: FADE - 30, left: 0, right: 0, flexGrow: 0 }} />
      <View style={{ position: 'absolute', right: 16, top: FADE + 20, gap: 10 }}>
        <RoundBtn icon={Expand} label={t('পুরো স্ক্রিনে ম্যাপ')} onPress={() => setFull(true)} dark />
        <RoundBtn icon={Navigation} label={t('Google / Apple Maps-এ খুলুন')} onPress={onDirections} />
      </View>
      <View
        pointerEvents="none"
        style={{ position: 'absolute', left: 16, top: FADE + 20, backgroundColor: 'rgba(20,21,24,0.72)', borderRadius: 14, paddingHorizontal: 10, paddingVertical: 6 }}
      >
        <Txt size={12.5} weight={600} color={colors.white}>
          {t('দুই আঙুলে সরান ও জুম করুন · ট্যাপে বড় ম্যাপ')}
        </Txt>
      </View>
      <Attribution style={{ right: 8, bottom: bottomInset + 6 }} />
      {full ? <FullMap lat={lat} lng={lng} name={name} onClose={() => setFull(false)} onDirections={onDirections} /> : null}
    </View>
  );
}

export function FullMap({ lat, lng, name, onClose, onDirections }: { lat: number; lng: number; name: string; onClose: () => void; onDirections: () => void }) {
  const { t } = useT();
  const insets = useSafeAreaInsets();
  const me = useMyLocation();
  const map = useRef<MapHandle>(null);
  const markers = [placeMarker('place', lat, lng), ...(me.status === 'granted' ? [meMarker(me.coords.lat, me.coords.lng)] : [])];

  return (
    <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: themed('#DCE4D2', '#1F3A30') }}>
        <MapCanvas ref={map} center={{ lat, lng }} zoom={12} markers={markers} oneFinger />

        {/* Top bar */}
        <View style={{ position: 'absolute', top: insets.top + 10, left: 16, right: 16, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <RoundBtn icon={ChevronLeft} label={t('ফিরে যান')} onPress={onClose} />
          <View
            style={{
              flex: 1,
              height: 46,
              borderRadius: 23,
              backgroundColor: 'rgba(255,255,255,0.95)',
              justifyContent: 'center',
              paddingHorizontal: 16,
              shadowColor: '#000',
              shadowOpacity: 0.14,
              shadowRadius: 10,
              shadowOffset: { width: 0, height: 4 },
              elevation: 3,
            }}
          >
            <Txt color={colors.ink} size={16} weight={700} numberOfLines={1}>
              {name}
            </Txt>
          </View>
        </View>
        <LayerChips style={{ position: 'absolute', top: insets.top + 66, left: 0, right: 0, flexGrow: 0 }} />

        {/* Right controls */}
        <View style={{ position: 'absolute', right: 16, top: insets.top + 130, gap: 10 }}>
          <RoundBtn icon={Plus} label={t('জুম ইন')} onPress={() => map.current?.zoomBy(2)} />
          <RoundBtn icon={Minus} label={t('জুম আউট')} onPress={() => map.current?.zoomBy(0.5)} />
          <RoundBtn icon={Crosshair} label={t('জায়গায় ফিরুন')} onPress={() => map.current?.flyTo({ lat, lng }, 13)} />
          {me.status === 'granted' ? <RoundBtn icon={LocateFixed} label={t('আমার অবস্থান')} onPress={() => map.current?.flyTo(me.coords, 14)} /> : null}
        </View>

        {/* Deeper navigation lives in the phone's map app */}
        <View style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 26 }}>
          <Pressable
            onPress={onDirections}
            accessibilityRole="button"
            style={({ pressed }) => ({
              height: 58,
              borderRadius: 22,
              backgroundColor: colors.ink,
              borderBottomWidth: 5,
              borderBottomColor: '#000',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              transform: [{ scale: pressed ? 0.98 : 1 }],
            })}
          >
            <Navigation size={20} color={colors.lime} />
            <Txt size={17} weight={800} color={colors.white}>
              {t('Google / Apple Maps-এ রাস্তা দেখুন')}
            </Txt>
          </Pressable>
        </View>
        <Attribution style={{ right: 8, bottom: insets.bottom + 4 }} />
      </View>
    </Modal>
  );
}
