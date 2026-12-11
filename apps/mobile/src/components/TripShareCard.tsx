/**
 * The trip share card from the design handoff ("TERRAVA Trip Share Card.dc.html"),
 * drawn live in React Native so any trip can fill it: poster title, verified
 * seal, polaroid photo, road-route map with a Bangladesh inset, and the
 * boarding pass with dates, crew and travel badge. Laid out in the design's
 * 1080 × 1350 space and scaled to `width`, so a capture is the shareable image.
 */
import { Image } from 'expo-image';
import { Compass, Landmark, Leaf, MapPin, Mountain, Plane, Trees, Waves, type LucideIcon } from 'lucide-react-native';
import { useId } from 'react';
import { Text, View, type TextStyle } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop, Text as SvgText, TextPath } from 'react-native-svg';

import { toMap } from '@/components/BdMap';
import { TileMap } from '@/components/TileMap';
import { avatarSource } from '@/components/ui';
import bdMap from '@/data/bd-map.json';
import { BADGES, driveText, placeCode, tripDates, type BadgeKind, type CardData, type CardTheme } from '@/services/shareCards';
import { brandFont, uiFont, type Weight } from '@/theme/fonts';

export const CARD_W = 1080;
/** Design tiles are 201 units for a 256px tile; the map box (470 × 504 units) at that scale, in tile pixels. */
const TILE_SCALE = 201 / 256;
const MAP_VW = 470 / TILE_SCALE;
const MAP_VH = 504 / TILE_SCALE;
export const CARD_H = 1350;

const INK = '#141518';
const LIME = '#CDE84A';
const TEAL = '#096759';
const DEEP = '#054A40';
const CREAM = '#ECE7DA';
const GREY = '#45484E';

type Palette = { bg: string; texture: number | null; title: string; shadow: string; sub: string; text: string; pillLine: string; pillText: string; sealDisk: boolean };
const THEMES: Record<CardTheme, Palette> = {
  green: { bg: TEAL, texture: require('../../assets/share-card/bg.webp'), title: LIME, shadow: DEEP, sub: CREAM, text: CREAM, pillLine: 'rgba(236,231,218,0.35)', pillText: LIME, sealDisk: false },
  night: { bg: INK, texture: null, title: LIME, shadow: '#000000', sub: CREAM, text: CREAM, pillLine: 'rgba(236,231,218,0.3)', pillText: LIME, sealDisk: false },
  paper: { bg: CREAM, texture: require('../../assets/share-card/tex-cream.webp'), title: TEAL, shadow: LIME, sub: INK, text: INK, pillLine: 'rgba(20,21,24,0.25)', pillText: TEAL, sealDisk: true },
};

const BADGE_ICON: Record<BadgeKind, LucideIcon> = { mountain: Mountain, sea: Waves, forest: Trees, tea: Leaf, history: Landmark, river: Waves, explorer: Compass };

const BANGLA = /[ঀ-৿]/;

/** Plain text in the card's fonts (Inter, or Anek Bangla when the text is Bangla). */
function T({ s, w = 700, color = INK, ls, font, lines = 1, style, children }: { s: number; w?: Weight; color?: string; ls?: number; font?: string; lines?: number; style?: TextStyle; children: string }) {
  const bangla = BANGLA.test(children);
  return (
    <Text
      allowFontScaling={false}
      numberOfLines={lines}
      style={[{ fontFamily: font ?? uiFont(bangla ? 'bn' : 'en', w), fontSize: s, lineHeight: s * (bangla ? 1.35 : 1.2), color, letterSpacing: ls, includeFontPadding: false }, style]}
    >
      {children}
    </Text>
  );
}

/** Font size that fits `text` in one line of `max` units (Melons is narrow; Sora fallback is wider). */
function fitSize(text: string, base: number, max: number) {
  const em = brandFont === 'Melons' ? 0.47 : 0.66;
  return Math.min(base, max / Math.max(text.length * em, 1));
}

export type TripShareCardProps = {
  data: CardData;
  width: number;
  km: number | null;
  /** Driving time in minutes. */
  driveMin?: number | null;
  /** True while the numbers are straight-line estimates (shown with ≈). */
  estimated?: boolean;
  path: [number, number][] | null;
};

export function TripShareCard({ data, width, km, driveMin, estimated, path }: TripShareCardProps) {
  const k = width / CARD_W;
  const u = (v: number) => v * k;
  const th = THEMES[data.theme];
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const { range, year } = tripDates(data.startDate, data.days);
  const title = data.title.toUpperCase();
  const sub = data.subtitle.toUpperCase();
  const titleSize = fitSize(title, 204, 740);
  const subSize = fitSize(sub, 96, 740);
  const fromCode = placeCode(data.from.name);
  const toCode = placeCode(data.to.name);
  const BadgeIcon = BADGE_ICON[data.badge];

  return (
    <View style={{ width, height: u(CARD_H), backgroundColor: th.bg, overflow: 'hidden' }}>
      {th.texture ? <Image source={th.texture} style={{ position: 'absolute', left: 0, top: 0, width, height: u(CARD_H), opacity: data.theme === 'paper' ? 0.8 : 1 }} contentFit="cover" /> : <Contours color="rgba(205,232,74,0.07)" />}

      {/* Header: app icon + wordmark, TRIP RECAP pill */}
      <View style={{ position: 'absolute', left: u(64), right: u(64), top: u(52), flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: u(16) }}>
          <Image source={require('../../assets/brand/terrava-icon.webp')} style={{ width: u(56), height: u(56), borderRadius: u(15) }} contentFit="cover" />
          <Image source={require('../../assets/brand/terrava-wordmark.png')} style={{ width: u(124), height: u(31) }} contentFit="contain" tintColor={th.text} accessibilityLabel="TERRAVA" />
        </View>
        <View style={{ height: u(44), paddingHorizontal: u(20), borderRadius: u(22), borderWidth: u(2), borderColor: th.pillLine, justifyContent: 'center' }}>
          <T s={u(16)} w={700} color={th.pillText} ls={u(3.5)}>
            {`TRIP RECAP · ${year}`}
          </T>
        </View>
      </View>

      {/* Title block */}
      <View style={{ position: 'absolute', left: u(58), top: u(138), width: u(760) }}>
        <Text
          allowFontScaling={false}
          numberOfLines={1}
          style={{
            fontFamily: brandFont,
            fontSize: u(titleSize),
            lineHeight: u(titleSize * 0.98),
            marginBottom: u(-titleSize * 0.14),
            color: th.title,
            textShadowColor: th.shadow,
            textShadowOffset: { width: 0, height: u(9) },
            textShadowRadius: 0.01,
          }}
        >
          {title}
        </Text>
        <Text
          allowFontScaling={false}
          numberOfLines={1}
          style={{
            fontFamily: brandFont,
            fontSize: u(subSize),
            lineHeight: u(subSize * 1.02),
            marginTop: u(12),
            marginLeft: u(6),
            color: th.sub,
            textShadowColor: th.shadow,
            textShadowOffset: { width: 0, height: u(6) },
            textShadowRadius: 0.01,
          }}
        >
          {sub}
        </Text>
        {data.placeLine ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: u(12), marginTop: u(14), marginLeft: u(8) }}>
            <MapPin size={u(26)} color={data.theme === 'paper' ? TEAL : LIME} strokeWidth={2.4} />
            <T s={u(28)} w={600} color={th.text}>
              {data.placeLine}
            </T>
          </View>
        ) : null}
      </View>

      {/* Verified seal (the handoff's own artwork) */}
      <View style={{ position: 'absolute', left: u(820), top: u(122), width: u(196), height: u(196) }}>
        {th.sealDisk ? <View style={{ position: 'absolute', left: u(4), top: u(4), width: u(188), height: u(188), borderRadius: u(94), backgroundColor: TEAL }} /> : null}
        <Image source={require('../../assets/share-card/seal.webp')} style={{ width: u(196), height: u(196) }} contentFit="contain" />
      </View>

      {/* Polaroid */}
      <View
        style={{
          position: 'absolute',
          left: u(66),
          top: u(486),
          width: u(440),
          height: u(480),
          backgroundColor: '#FFFDF6',
          borderRadius: u(6),
          paddingTop: u(16),
          paddingHorizontal: u(16),
          transform: [{ rotate: '-3.4deg' }],
          shadowColor: '#000',
          shadowOpacity: 0.4,
          shadowRadius: u(30),
          shadowOffset: { width: 0, height: u(26) },
          elevation: 10,
        }}
      >
        {data.photo != null ? (
          <Image source={typeof data.photo === 'string' ? { uri: data.photo } : data.photo} style={{ width: u(408), height: u(398), borderRadius: u(3) }} contentFit="cover" />
        ) : (
          <View style={{ width: u(408), height: u(398), borderRadius: u(3), backgroundColor: '#D9DCCB', alignItems: 'center', justifyContent: 'center' }}>
            <Mountain size={u(90)} color={TEAL} />
          </View>
        )}
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: u(12), paddingHorizontal: u(6) }}>
          <T s={u(15)} w={800} color={TEAL} ls={u(2.1)}>
            {`DAY ${data.dayNo}`}
          </T>
          {data.caption ? (
            <T s={u(21)} w={700} color={INK} style={{ flexShrink: 1 }}>
              {data.caption}
            </T>
          ) : null}
        </View>
        <View style={{ position: 'absolute', left: u(150), top: u(-18), width: u(140), height: u(38), backgroundColor: 'rgba(205,232,74,0.9)', transform: [{ rotate: '4deg' }] }} />
      </View>

      {/* Route map */}
      <View
        style={{
          position: 'absolute',
          left: u(548),
          top: u(468),
          width: u(470),
          height: u(504),
          transform: [{ rotate: '1.6deg' }],
          borderRadius: u(22),
          shadowColor: '#000',
          shadowOpacity: 0.4,
          shadowRadius: u(27),
          shadowOffset: { width: 0, height: u(24) },
          elevation: 10,
        }}
      >
        <View style={{ flex: 1, borderRadius: u(22), overflow: 'hidden', backgroundColor: CREAM }}>
          {/* The map is laid out at the design's tile scale (256px tiles shown at 201 units) and scaled
              down, so its labels and roads look like the handoff at any card size. */}
          <View style={{ position: 'absolute', left: (u(470) - MAP_VW) / 2, top: (u(504) - MAP_VH) / 2, width: MAP_VW, height: MAP_VH, transform: [{ scale: TILE_SCALE * k }] }}>
            <TileMap
              points={[
                { key: 'from', lat: data.from.lat, lng: data.from.lng },
                { key: 'to', lat: data.to.lat, lng: data.to.lng },
              ]}
              height={MAP_VH}
              radius={0}
              maxZoom={11}
              mapStyle="topo-v2"
              attribution={false}
              layer={(toXY) => <RouteLine toXY={toXY} from={data.from} to={data.to} path={path} k={1 / TILE_SCALE} />}
              renderPoint={(p, x, y) => {
                const v = (d: number) => d / TILE_SCALE;
                return p.key === 'from' ? (
                  <>
                    <View style={{ position: 'absolute', left: x - v(13), top: y - v(13), width: v(26), height: v(26), borderRadius: v(13), backgroundColor: '#fff', borderWidth: v(5), borderColor: INK }} />
                    <View style={{ position: 'absolute', left: Math.max(x - v(60), v(10)), top: y + v(20), height: v(30), paddingHorizontal: v(11), borderRadius: v(15), backgroundColor: '#FFFDF6', justifyContent: 'center', borderBottomWidth: v(3), borderBottomColor: 'rgba(20,21,24,0.18)' }}>
                      <T s={v(15)} w={800}>
                        {data.from.name}
                      </T>
                    </View>
                  </>
                ) : (
                  <>
                    <View style={{ position: 'absolute', left: x - v(24), top: y - v(24), width: v(48), height: v(48), borderRadius: v(24), borderWidth: v(3), borderColor: INK, borderStyle: 'dashed', backgroundColor: 'rgba(205,232,74,0.3)' }} />
                    <View style={{ position: 'absolute', left: x - v(14), top: y - v(14), width: v(28), height: v(28), borderRadius: v(14), backgroundColor: LIME, borderWidth: v(5), borderColor: INK }} />
                    <View style={{ position: 'absolute', right: MAP_VW - x + v(30), top: y - v(22), height: v(40), paddingHorizontal: v(14), borderRadius: v(12), backgroundColor: INK, justifyContent: 'center' }}>
                      <T s={v(21)} w={800} color={LIME}>
                        {data.to.name}
                      </T>
                    </View>
                  </>
                );
              }}
            />
          </View>
          {/* map tint like the design (saturate .75, sepia, teal wash) */}
          <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, backgroundColor: 'rgba(236,231,218,0.16)' }} />
          <Svg pointerEvents="none" width={u(470)} height={u(86)} style={{ position: 'absolute', left: 0, top: 0 }}>
            <Defs>
              <LinearGradient id={`fade${uid}`} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={CREAM} stopOpacity={0.96} />
                <Stop offset="1" stopColor={CREAM} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width={u(470)} height={u(86)} fill={`url(#fade${uid})`} />
          </Svg>
          <View style={{ position: 'absolute', left: u(22), top: u(20), right: u(22), flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <T s={u(15)} w={800} color={TEAL} ls={u(3.3)}>
              TRIP ROUTE
            </T>
            <T s={u(9)} w={600} color="rgba(20,21,24,0.55)">
              © MapTiler © OpenStreetMap
            </T>
          </View>
          <BdInset from={data.from} to={data.to} k={k} />
        </View>
        <View style={{ position: 'absolute', right: u(-26), top: u(18), width: u(110), height: u(34), backgroundColor: 'rgba(236,231,218,0.85)', transform: [{ rotate: '38deg' }] }} />
      </View>

      {/* Boarding pass */}
      <View
        style={{
          position: 'absolute',
          left: u(40),
          top: u(1004),
          width: u(1000),
          height: u(306),
          shadowColor: '#000',
          shadowOpacity: 0.35,
          shadowRadius: u(30),
          shadowOffset: { width: 0, height: u(24) },
          elevation: 12,
        }}
      >
        <View style={{ flex: 1, borderRadius: u(26), overflow: 'hidden', backgroundColor: CREAM }}>
          <Image source={require('../../assets/share-card/tex-cream.webp')} style={{ position: 'absolute', left: u(-200), top: u(-260), width: u(1500), height: u(880), opacity: 0.75 }} contentFit="cover" />
          {/* header strip */}
          <View style={{ position: 'absolute', left: 0, top: 0, width: u(712), height: u(58), backgroundColor: INK, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: u(34), paddingRight: u(30) }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: u(12) }}>
              <Plane size={u(22)} color={LIME} fill={LIME} style={{ transform: [{ rotate: '45deg' }] }} />
              <T s={u(16)} w={800} color={LIME} ls={u(4.5)}>
                BOARDING PASS
              </T>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: u(10) }}>
              <Image source={require('../../assets/brand/terrava-wordmark.png')} style={{ width: u(73), height: u(18) }} contentFit="contain" tintColor={CREAM} accessibilityLabel="TERRAVA" />
              <View style={{ width: u(5), height: u(5), borderRadius: u(3), backgroundColor: LIME }} />
              <T s={u(16)} w={600} color={CREAM}>
                Made for the Journey.
              </T>
            </View>
          </View>
          <View style={{ position: 'absolute', left: u(712), top: 0, width: u(288), height: u(58), backgroundColor: LIME, alignItems: 'center', justifyContent: 'center' }}>
            <T s={u(15)} w={800} ls={u(3.9)}>
              TRAVEL BADGE
            </T>
          </View>

          {/* from → to */}
          <View style={{ position: 'absolute', left: u(34), top: u(76), width: u(648), flexDirection: 'row', alignItems: 'center', gap: u(20) }}>
            <View style={{ gap: u(2) }}>
              <T s={u(13)} w={800} color={TEAL} ls={u(2.9)}>
                FROM
              </T>
              <Text allowFontScaling={false} style={{ fontFamily: brandFont, fontSize: u(84), lineHeight: u(80), color: INK }}>
                {fromCode}
              </Text>
              <T s={u(18)} w={600} color={GREY} style={{ maxWidth: u(180) }}>
                {data.from.name}
              </T>
            </View>
            <View style={{ flex: 1, height: u(96) }}>
              <Svg width="100%" height={u(96)} viewBox="0 0 300 96" preserveAspectRatio="none" style={{ position: 'absolute', left: 0, top: 0 }}>
                <Path d="M6 70 C 80 6, 220 6, 294 70" fill="none" stroke={INK} strokeWidth={3} strokeDasharray="2 9" strokeLinecap="round" />
                <Circle cx={6} cy={70} r={6} fill={INK} />
                <Circle cx={294} cy={70} r={7} fill={LIME} stroke={INK} strokeWidth={3} />
              </Svg>
              <View style={{ position: 'absolute', top: u(6), left: 0, right: 0, alignItems: 'center' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: u(8), height: u(34), paddingHorizontal: u(14), borderRadius: u(17), backgroundColor: INK }}>
                  <Plane size={u(18)} color={LIME} fill={LIME} style={{ transform: [{ rotate: '45deg' }] }} />
                  <T s={u(driveMin ? 15.5 : 17)} w={800} color={LIME}>
                    {km != null ? `${estimated ? '≈ ' : ''}${km.toLocaleString('en-US')} km${driveMin ? ` · ${driveText(driveMin)}` : ''}` : '— km'}
                  </T>
                </View>
              </View>
              <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' }}>
                <T s={u(13)} w={800} color={TEAL} ls={u(2.9)}>
                  {`${title} ${sub}`}
                </T>
              </View>
            </View>
            <View style={{ gap: u(2), alignItems: 'flex-end' }}>
              <T s={u(13)} w={800} color={TEAL} ls={u(2.9)}>
                TO
              </T>
              <Text allowFontScaling={false} style={{ fontFamily: brandFont, fontSize: u(84), lineHeight: u(80), color: INK }}>
                {toCode}
              </Text>
              <T s={u(18)} w={600} color={GREY} style={{ maxWidth: u(240), textAlign: 'right' }}>
                {data.placeLine || data.to.name}
              </T>
            </View>
          </View>

          {/* stats */}
          <View style={{ position: 'absolute', left: u(34), top: u(206), width: u(648), paddingTop: u(18), borderTopWidth: u(2), borderStyle: 'dashed', borderColor: 'rgba(20,21,24,0.2)', flexDirection: 'row', gap: u(18) }}>
            <Stat k={k} label="DATE" value={range} flex={1.25} extra={String(year)} />
            <Stat k={k} label="DURATION" value={`${data.days} ${data.days === 1 ? 'Day' : 'Days'}`} flex={0.8} />
            <Stat k={k} label="EXPLORED" value={`${data.places} ${data.places === 1 ? 'Place' : 'Places'}`} flex={0.95} />
            <View style={{ flex: 1.4, gap: u(7) }}>
              <T s={u(13)} w={800} color={TEAL} ls={u(2.6)}>
                CREW
              </T>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: u(10) }}>
                {data.friends > 0 ? (
                  <View style={{ flexDirection: 'row' }}>
                    {Array.from({ length: Math.min(data.friends, 6) }, (_, i) => (
                      <Image
                        key={i}
                        source={avatarSource(`av-${i + 1}`)}
                        style={{ width: u(34), height: u(34), borderRadius: u(17), marginLeft: i ? u(-11) : 0, borderWidth: u(3), borderColor: CREAM }}
                      />
                    ))}
                  </View>
                ) : null}
                <T s={u(18)} w={800}>
                  {data.friends === 0 ? 'Solo trip' : `${data.friends} ${data.friends === 1 ? 'Friend' : 'Friends'}`}
                </T>
              </View>
            </View>
          </View>

          {/* perforation */}
          <View style={{ position: 'absolute', left: u(711), top: u(24), bottom: u(24), borderLeftWidth: u(3), borderStyle: 'dashed', borderColor: 'rgba(20,21,24,0.28)' }} />

          {/* badge */}
          <View style={{ position: 'absolute', left: u(724), top: u(68), width: u(264), alignItems: 'center', gap: u(10) }}>
            <View style={{ width: u(150), height: u(150), transform: [{ rotate: '-8deg' }] }}>
              <Svg width={u(150)} height={u(150)} viewBox="0 0 214 214">
                <Defs>
                  <Path id={`arcA${uid}`} d="M107 107 m-80 0 a80 80 0 1 1 160 0" />
                  <Path id={`arcB${uid}`} d="M107 107 m-86 0 a86 86 0 0 0 172 0" />
                </Defs>
                <Circle cx={107} cy={107} r={104} fill={LIME} stroke={INK} strokeWidth={5} />
                <Circle cx={107} cy={107} r={62} fill={INK} />
                <SvgText fontFamily={uiFont('en', 800)} fontSize={BADGES[data.badge].length > 17 ? 15 : 19} fontWeight="800" letterSpacing={3} fill={INK} textAnchor="middle">
                  <TextPath href={`#arcA${uid}`} startOffset="50%">
                    {BADGES[data.badge].toUpperCase()}
                  </TextPath>
                </SvgText>
                <SvgText fontFamily={uiFont('en', 700)} fontSize={14} fontWeight="700" letterSpacing={3} fill={TEAL} textAnchor="middle">
                  <TextPath href={`#arcB${uid}`} startOffset="50%">
                    {`TRAVEL BADGE · ${year}`}
                  </TextPath>
                </SvgText>
                {data.badge === 'mountain' ? (
                  <>
                    <Path d="M74 132 L96 94 L108 112 L119 98 L140 132 Z" fill={LIME} stroke={LIME} strokeWidth={4} strokeLinejoin="round" />
                    <Path d="M90 104 L96 94 L102 103" fill="none" stroke={INK} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
                  </>
                ) : null}
              </Svg>
              {data.badge !== 'mountain' ? (
                <View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
                  <BadgeIcon size={u(44)} color={LIME} strokeWidth={2.4} />
                </View>
              ) : null}
            </View>
            <T s={u(20)} w={800}>
              {BADGES[data.badge]}
            </T>
            <Barcode seed={`${data.title}${data.startDate}`} k={k} />
          </View>

          {/* ticket notches */}
          <View style={{ position: 'absolute', left: u(692), top: u(-20), width: u(40), height: u(40), borderRadius: u(20), backgroundColor: th.bg }} />
          <View style={{ position: 'absolute', left: u(692), bottom: u(-20), width: u(40), height: u(40), borderRadius: u(20), backgroundColor: th.bg }} />
        </View>
      </View>
    </View>
  );
}

function Stat({ k, label, value, extra, flex }: { k: number; label: string; value: string; extra?: string; flex: number }) {
  return (
    <View style={{ flex, gap: 5 * k }}>
      <T s={13 * k} w={800} color={TEAL} ls={2.6 * k}>
        {label}
      </T>
      <T s={24 * k} w={800} ls={-0.5 * k}>
        {value}
      </T>
      {extra ? (
        <T s={15 * k} w={600} color={GREY}>
          {extra}
        </T>
      ) : null}
    </View>
  );
}

/** Road route (or a gentle arc until it loads), drawn the design's way: ink casing, lime line. */
function RouteLine({ toXY, from, to, path, k }: { toXY: (lat: number, lng: number) => { x: number; y: number }; from: { lat: number; lng: number }; to: { lat: number; lng: number }; path: [number, number][] | null; k: number }) {
  let d: string;
  if (path && path.length > 1) {
    d = path.map(([lat, lng], i) => {
      const p = toXY(lat, lng);
      return `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
    }).join(' ');
  } else {
    const a = toXY(from.lat, from.lng);
    const b = toXY(to.lat, to.lng);
    const mx = (a.x + b.x) / 2 - (b.y - a.y) * 0.18;
    const my = (a.y + b.y) / 2 + (b.x - a.x) * 0.18;
    d = `M${a.x} ${a.y} Q${mx} ${my} ${b.x} ${b.y}`;
  }
  return (
    <Svg width="100%" height="100%" style={{ position: 'absolute', left: 0, top: 0 }}>
      <Path d={d} stroke={INK} strokeWidth={13 * k} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <Path d={d} stroke={LIME} strokeWidth={6.5 * k} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Small Bangladesh outline with the trip drawn on it, bottom-right of the map. */
function BdInset({ from, to, k }: { from: { name: string; lat: number; lng: number }; to: { name: string; lat: number; lng: number }; k: number }) {
  const a = toMap(from.lat, from.lng);
  const b = toMap(to.lat, to.lng);
  const label = `${from.name.split(/[ ,]/)[0]} → ${to.name.split(/[ ,]/)[0]}`.toUpperCase();
  return (
    <View
      style={{
        position: 'absolute',
        right: 14 * k,
        bottom: 14 * k,
        width: 124 * k,
        height: 156 * k,
        borderRadius: 14 * k,
        backgroundColor: 'rgba(255,253,246,0.96)',
        borderBottomWidth: 4 * k,
        borderBottomColor: 'rgba(20,21,24,0.16)',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6 * k,
      }}
    >
      <Svg width={80 * k} height={110 * k} viewBox="0 0 800 1105">
        <Path d={(bdMap as { outline: string }).outline} fill="#CFE3DA" stroke={TEAL} strokeWidth={10} />
        <Path d={`M${a.x} ${a.y} Q${(a.x + b.x) / 2} ${Math.min(a.y, b.y) - 60} ${b.x} ${b.y}`} stroke={INK} strokeWidth={22} fill="none" strokeLinecap="round" />
        <Path d={`M${a.x} ${a.y} Q${(a.x + b.x) / 2} ${Math.min(a.y, b.y) - 60} ${b.x} ${b.y}`} stroke={LIME} strokeWidth={11} fill="none" strokeLinecap="round" />
        <Circle cx={a.x} cy={a.y} r={22} fill={INK} />
        <Circle cx={b.x} cy={b.y} r={26} fill={LIME} stroke={INK} strokeWidth={9} />
      </Svg>
      <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: uiFont('en', 800), fontSize: 11 * k, letterSpacing: 0.6 * k, color: TEAL, maxWidth: 118 * k }}>
        {label}
      </Text>
    </View>
  );
}

/** Deterministic barcode from the trip, so the same card always looks the same. */
function Barcode({ seed, k }: { seed: string; k: number }) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  const bars: { w: number; gap: number }[] = [];
  let used = 0;
  while (used < 200) {
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    const w = 1.6 + ((h >>> 3) % 4) * 1.6;
    const gap = 1.6 + ((h >>> 9) % 3) * 1.6;
    if (used + w > 210) break;
    bars.push({ w, gap });
    used += w + gap;
  }
  return (
    <View style={{ width: 210 * k, height: 34 * k, flexDirection: 'row' }}>
      {bars.map((b, i) => (
        <View key={i} style={{ width: b.w * k, marginRight: b.gap * k, backgroundColor: INK }} />
      ))}
    </View>
  );
}

/** Faint topographic lines for the plain themes. */
function Contours({ color }: { color: string }) {
  return (
    <Svg width="100%" height="100%" style={{ position: 'absolute' }} viewBox="0 0 100 125" preserveAspectRatio="none">
      {Array.from({ length: 12 }, (_, i) => (
        <Path key={i} d={`M-5 ${6 + i * 10} C 18 ${i * 10}, 32 ${14 + i * 10}, 52 ${7 + i * 10} S 86 ${i * 10}, 105 ${9 + i * 10}`} stroke={color} strokeWidth={0.4} fill="none" />
      ))}
    </Svg>
  );
}
