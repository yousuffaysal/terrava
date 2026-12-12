/**
 * Real map from MapTiler raster tiles (OpenStreetMap data), composed in plain
 * React Native so it works in Expo Go and on web. Fits the given points,
 * draws the design's numbered pins (40px, white ring, stem) and keeps the
 * attribution MapTiler and OSM require. Static: no pan/zoom.
 */
import { Image } from 'expo-image';
import { Fragment, useState, type ReactNode } from 'react';
import { Pressable, View, type LayoutChangeEvent } from 'react-native';

import { colors, currentScheme, themed } from '@/theme/tokens';

import { Txt } from './Txt';

const KEY = process.env.EXPO_PUBLIC_MAPTILER_KEY;
export const mapConfigured = Boolean(KEY && !KEY.startsWith('YOUR'));

const TILE = 256;
const STYLE = 'streets-v2';

export type MapPoint = { key: string; lat: number; lng: number; label?: string; tone?: 'teal' | 'ink' | 'red' | 'lime' };

/** Web-mercator world pixel at zoom z. */
function project(lat: number, lng: number, z: number) {
  const s = TILE * 2 ** z;
  const sin = Math.min(Math.max(Math.sin((lat * Math.PI) / 180), -0.9999), 0.9999);
  return { x: ((lng + 180) / 360) * s, y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * s };
}

function fit(points: MapPoint[], w: number, h: number, pad: number, maxZoom: number) {
  const lats = points.map((p) => p.lat);
  const lngs = points.map((p) => p.lng);
  const c = { lat: (Math.min(...lats) + Math.max(...lats)) / 2, lng: (Math.min(...lngs) + Math.max(...lngs)) / 2 };
  for (let z = maxZoom; z >= 3; z--) {
    const a = project(Math.max(...lats), Math.min(...lngs), z);
    const b = project(Math.min(...lats), Math.max(...lngs), z);
    if (b.x - a.x <= w - pad * 2 && b.y - a.y <= h - pad * 2) return { center: c, zoom: z };
  }
  return { center: c, zoom: 3 };
}

const PIN: Record<NonNullable<MapPoint['tone']>, { bg: string; fg: string }> = {
  teal: { bg: colors.teal, fg: colors.limeBright },
  ink: { bg: colors.ink, fg: colors.white },
  red: { bg: colors.red, fg: colors.white },
  lime: { bg: colors.lime, fg: colors.ink },
};

export function TileMap({
  points,
  height = 186,
  radius = 28,
  maxZoom = 12,
  center: fixedCenter,
  zoom: fixedZoom,
  onPointPress,
  overlay,
  renderPoint,
  layer,
  mapStyle = STYLE,
  attribution = true,
  insetTop = 0,
}: {
  points: MapPoint[];
  height?: number;
  radius?: number;
  maxZoom?: number;
  center?: { lat: number; lng: number };
  zoom?: number;
  onPointPress?: (key: string) => void;
  /** Extra absolutely-positioned content (legend, buttons). */
  overlay?: ReactNode;
  /** Custom marker, positioned by the caller around (x, y) in map pixels. */
  renderPoint?: (p: MapPoint, x: number, y: number) => ReactNode;
  /** Drawn between tiles and markers; gets a projector and pixels per metre at the centre. */
  layer?: (toXY: (lat: number, lng: number) => { x: number; y: number }, pxPerMetre: number) => ReactNode;
  /** MapTiler style id (streets-v2, topo-v2, outdoor-v2…). */
  mapStyle?: string;
  /** Draw the built-in attribution; turn off only when the caller shows its own. */
  attribution?: boolean;
  /** Height covered by content floating over the top of the map; points are fitted below it. */
  insetTop?: number;
}) {
  const [w, setW] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setW(Math.round(e.nativeEvent.layout.width));

  let body: ReactNode = null;
  if (w > 0 && mapConfigured && (points.length || fixedCenter)) {
    const visibleH = Math.max(height - insetTop, 80);
    const auto = points.length ? fit(points, w, visibleH, 34, maxZoom) : { center: fixedCenter!, zoom: fixedZoom ?? 10 };
    const center = fixedCenter ?? auto.center;
    const z = fixedZoom ?? auto.zoom;
    const c = project(center.lat, center.lng, z);
    const left = c.x - w / 2;
    // Centre the fitted area in the part of the map below the inset.
    const top = c.y - insetTop - visibleH / 2;
    const n = 2 ** z;
    const tiles: ReactNode[] = [];
    for (let tx = Math.floor(left / TILE); tx <= Math.floor((left + w) / TILE); tx++) {
      for (let ty = Math.floor(top / TILE); ty <= Math.floor((top + height) / TILE); ty++) {
        if (ty < 0 || ty >= n) continue;
        const wx = ((tx % n) + n) % n;
        tiles.push(
          <Image
            key={`${tx}-${ty}`}
            source={{ uri: `https://api.maptiler.com/maps/${mapStyle === STYLE && currentScheme() === 'dark' ? 'streets-v2-dark' : mapStyle}/256/${z}/${wx}/${ty}@2x.png?key=${KEY}` }}
            style={{ position: 'absolute', left: tx * TILE - left, top: ty * TILE - top, width: TILE, height: TILE }}
            cachePolicy="disk"
            transition={200}
          />,
        );
      }
    }
    const toXY = (lat: number, lng: number) => {
      const q = project(lat, lng, z);
      return { x: q.x - left, y: q.y - top };
    };
    const pxPerMetre = (TILE * n) / (40075016.686 * Math.cos((center.lat * Math.PI) / 180));
    body = (
      <>
        {tiles}
        {layer ? layer(toXY, pxPerMetre) : null}
        {points.map((p) => {
          const { x, y } = toXY(p.lat, p.lng);
          if (x < -20 || x > w + 20 || y < 0 || y > height + 50) return null;
          if (renderPoint) return <Fragment key={p.key}>{renderPoint(p, x, y)}</Fragment>;
          const tone = PIN[p.tone ?? 'ink'];
          return (
            <Pressable
              key={p.key}
              onPress={onPointPress ? () => onPointPress(p.key) : undefined}
              accessibilityRole={onPointPress ? 'button' : undefined}
              hitSlop={6}
              style={{ position: 'absolute', left: x - 20, top: y - 53, alignItems: 'center' }}
            >
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  backgroundColor: tone.bg,
                  borderWidth: 3,
                  borderColor: colors.white,
                  alignItems: 'center',
                  justifyContent: 'center',
                  shadowColor: '#000',
                  shadowOpacity: 0.2,
                  shadowRadius: 14,
                  shadowOffset: { width: 0, height: 6 },
                  elevation: 4,
                }}
              >
                {p.label ? (
                  <Txt size={17} weight={700} color={tone.fg} style={{ lineHeight: 22 }}>
                    {p.label}
                  </Txt>
                ) : (
                  <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: tone.fg }} />
                )}
              </View>
              <View style={{ width: 3, height: 10, backgroundColor: colors.surface }} />
            </Pressable>
          );
        })}
        {attribution ? (
          <View style={{ position: 'absolute', right: 0, bottom: 0, backgroundColor: 'rgba(255,255,255,0.75)', paddingHorizontal: 6, paddingVertical: 1, borderTopLeftRadius: 8 }}>
            <Txt font="label" size={9} color={colors.text2} style={{ lineHeight: 12 }}>
              © MapTiler © OpenStreetMap
            </Txt>
          </View>
        ) : null}
      </>
    );
  }

  return (
    <View onLayout={onLayout} style={{ height, borderRadius: radius, overflow: 'hidden', backgroundColor: themed('#DCE4D2', '#1F3A30') }}>
      {body}
      {overlay}
    </View>
  );
}
