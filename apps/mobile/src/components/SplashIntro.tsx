/**
 * Launch splash, a short film over the app on every start:
 *
 *  1. Close up, at dusk: a lime pen traces Bangladesh's border and the camera rides with it,
 *     a short comet of light behind the nib, the coordinates under it ticking, wisps of cloud
 *     streaming past.
 *  2. Most of the way round, the camera pulls back and up into the sky: the whole country comes
 *     into view as the pen closes the line, the rivers and the land fill in, and a few of the
 *     places people travel for light up, one by one.
 *  3. The mark settles in, then the TERRAVA wordmark rises, then the motto.
 *  4. The clouds part to either side, and the whole sky lifts away like a curtain to reveal the app.
 *
 * The camera is an animated transform on one screen-sized SVG group, so the line stays sharp at
 * every zoom. Clouds are soft generated textures (assets/splash); the rest is real map data.
 * Tap skips to the curtain; Reduce Motion skips the film.
 */
import { Image } from 'expo-image';
import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { Txt } from './Txt';
import map from '@/data/bd-map.json';
import pen from '@/data/bd-pen.json';
import { toBanglaDigits, useT } from '@/i18n';
import { colors } from '@/theme/tokens';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedG = Animated.createAnimatedComponent(G);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const RIVERS_LEN = 10200;
const LINE = pen.len;
const TRAIL = 230; // the bright comet behind the nib, in map units
const ZOOM = 2.7; // close-up magnification at the start
const STEPS = pen.samples.map((_, i) => i / (pen.samples.length - 1));
const PEN_X = pen.samples.map((p) => p[0]);
const PEN_Y = pen.samples.map((p) => p[1]);

/** Map units → degrees (inverse of the affine projection stored with the map). */
function toLatLng(x: number, y: number) {
  const [a, b, c] = map.project.x;
  const [d, e, f] = map.project.y;
  // x = a·lng + b·lat + c ; y = d·lng + e·lat + f
  const det = a * e - b * d;
  return { lng: ((x - c) * e - b * (y - f)) / det, lat: (a * (y - f) - d * (x - c)) / det };
}
const toMap = (lat: number, lng: number) => ({
  x: map.project.x[0] * lng + map.project.x[1] * lat + map.project.x[2],
  y: map.project.y[0] * lng + map.project.y[1] * lat + map.project.y[2],
});

/** Places people travel for, lighting up once the whole country is in view. */
const SPOTS = [
  { bn: 'সিলেট', en: 'Sylhet', lat: 25.0, lng: 91.95 },
  { bn: 'সাজেক', en: 'Sajek', lat: 23.38, lng: 92.29 },
  { bn: 'ঢাকা', en: 'Dhaka', lat: 23.81, lng: 90.41 },
  { bn: 'সুন্দরবন', en: 'Sundarbans', lat: 22.0, lng: 89.3 },
  { bn: 'কক্সবাজার', en: "Cox's Bazar", lat: 21.43, lng: 91.98 },
].map((s) => ({ ...s, ...toMap(s.lat, s.lng) }));
const SOFT = Easing.bezier(0.25, 0.1, 0.25, 1);
const OUT = Easing.bezier(0.2, 0.8, 0.2, 1);
const CURTAIN = Easing.bezier(0.7, 0, 0.25, 1);
const PULL = Easing.bezier(0.65, 0, 0.3, 1);

const SKY_TOP = '#01130F';
const SKY_MID = '#03302A';
const SKY_LOW = colors.deepGreen;

const CLOUD_LEFT = require('../../assets/splash/cloud-left.webp');
const CLOUD_RIGHT = require('../../assets/splash/cloud-right.webp');
const WISP = require('../../assets/splash/cloud-wisp.webp');

export function SplashIntro({ onDone }: { onDone: () => void }) {
  const { width: W, height: H } = useWindowDimensions();
  const [v] = useState(() => ({
    drift: new Animated.Value(0), // 0→1 over the whole film: slow cloud drift
    pen: new Animated.Value(0), // JS-driven: how much of the border is drawn (the camera rides it)
    pull: new Animated.Value(0), // JS-driven: close-up (0) → whole country (1)
    climb: new Animated.Value(0), // the same move on the native side, for the clouds
    spots: new Animated.Value(0),
    rivers: new Animated.Value(0), // JS-driven
    land: new Animated.Value(0),
    mark: new Animated.Value(0),
    word: new Animated.Value(0),
    tag: new Animated.Value(0),
    part: new Animated.Value(0), // clouds open
    lift: new Animated.Value(0), // sky rises away
  }));
  const [skipped, setSkipped] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const at = (a: Animated.Value, duration: number, delay: number, easing = OUT, native = true) =>
      Animated.timing(a, { toValue: 1, duration, delay, easing, useNativeDriver: native });
    const film = Animated.parallel([
      at(v.drift, 7000, 0, Easing.linear),
      Animated.sequence([
        Animated.timing(v.pen, { toValue: 0.62, duration: 2500, easing: Easing.bezier(0.42, 0, 0.7, 1), useNativeDriver: false }),
        Animated.timing(v.pen, { toValue: 1, duration: 1150, easing: Easing.bezier(0.2, 0.6, 0.3, 1), useNativeDriver: false }),
      ]),
      at(v.pull, 1900, 2000, PULL, false),
      at(v.climb, 1900, 2000, PULL),
      at(v.rivers, 1700, 3200, SOFT, false),
      at(v.land, 1300, 3400, SOFT),
      at(v.spots, 1300, 3900, Easing.linear),
      at(v.mark, 1000, 3900),
      at(v.word, 800, 4450),
      at(v.tag, 800, 4950),
      at(v.part, 1300, 5800, CURTAIN),
      at(v.lift, 1000, 6100, CURTAIN),
    ]);
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (cancelled) return;
      if (reduce) setTimeout(onDone, 700);
      else film.start(({ finished }) => finished && onDone());
    });
    return () => {
      cancelled = true;
      film.stop();
    };
  }, [v, onDone]);

  // A tap skips straight to the curtain.
  const skip = () => {
    if (skipped) return;
    setSkipped(true);
    [v.pen, v.pull, v.climb, v.rivers, v.land, v.spots, v.mark, v.word, v.tag].forEach((a) => {
      a.stopAnimation();
      a.setValue(1);
    });
    Animated.parallel([
      Animated.timing(v.part, { toValue: 1, duration: 900, easing: CURTAIN, useNativeDriver: true }),
      Animated.timing(v.lift, { toValue: 1, duration: 800, delay: 150, easing: CURTAIN, useNativeDriver: true }),
    ]).start(({ finished }) => finished && onDone());
  };

  // Map: fills most of the width, sitting in the lower part of the sky.
  const mapW = Math.min(W * 0.92, 470);
  const mapH = (mapW * map.H) / map.W;
  const mapTop = H * 0.38;

  // Camera: a map unit u lands on screen at anchor + S·(u − focus). Close up, the focus is the nib
  // and S is ZOOM× the final scale; pulled back, the focus is the map's centre and it sits in place.
  const cam = useMemo(() => {
    const B = mapW / map.W;
    const penX = v.pen.interpolate({ inputRange: STEPS, outputRange: PEN_X });
    const penY = v.pen.interpolate({ inputRange: STEPS, outputRange: PEN_Y });
    const keep = v.pull.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
    const S = v.pull.interpolate({ inputRange: [0, 1], outputRange: [B * ZOOM, B] });
    const fx = Animated.add(Animated.multiply(penX, keep), v.pull.interpolate({ inputRange: [0, 1], outputRange: [0, map.W / 2] }));
    const fy = Animated.add(Animated.multiply(penY, keep), v.pull.interpolate({ inputRange: [0, 1], outputRange: [0, map.H / 2] }));
    const ax = W / 2;
    const ay = v.pull.interpolate({ inputRange: [0, 1], outputRange: [H * 0.56, mapTop + mapH / 2] });
    return {
      B,
      penX,
      penY,
      S,
      tx: Animated.subtract(ax, Animated.multiply(S, fx)),
      ty: Animated.subtract(ay, Animated.multiply(S, fy)),
    };
  }, [v, W, H, mapW, mapH, mapTop]);

  // Coordinates under the nib, ticking as it travels.
  const { t, lang } = useT();
  const [coord, setCoord] = useState(() => toLatLng(PEN_X[0], PEN_Y[0]));
  useEffect(() => {
    let last = '';
    const id = v.pen.addListener(({ value }) => {
      const f = value * (PEN_X.length - 1);
      const i = Math.min(PEN_X.length - 2, Math.floor(f));
      const k = f - i;
      const ll = toLatLng(PEN_X[i] + (PEN_X[i + 1] - PEN_X[i]) * k, PEN_Y[i] + (PEN_Y[i + 1] - PEN_Y[i]) * k);
      const key = `${ll.lat.toFixed(2)},${ll.lng.toFixed(2)}`;
      if (key !== last) {
        last = key;
        setCoord(ll);
      }
    });
    return () => v.pen.removeListener(id);
  }, [v]);
  const deg = (x: number, [bnPos, bnNeg, enPos, enNeg]: [string, string, string, string]) => {
    const d = `${Math.abs(x).toFixed(2)}°`;
    return lang === 'bn' ? `${toBanglaDigits(d)} ${x >= 0 ? bnPos : bnNeg}` : `${d} ${x >= 0 ? enPos : enNeg}`;
  };


  // The curtain carries a soft tail so its lower edge never reads as a hard line.
  const TAIL = 160;
  const rise = { transform: [{ translateY: v.lift.interpolate({ inputRange: [0, 1], outputRange: [0, -(H + TAIL)] }) }] };

  // Clouds: two banks slowly easing apart, then parting fully; two wisps drifting at different depths.
  const bankW = W * 1.25;
  const bankH = H * 1.3;
  const bank = (side: -1 | 1) => ({
    position: 'absolute' as const,
    top: side < 0 ? -H * 0.12 : -H * 0.04,
    left: side < 0 ? -bankW * 0.52 : W - bankW * 0.48,
    width: bankW,
    height: bankH,
    opacity: v.part.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 0.9, 0] }),
    transform: [
      {
        translateX: Animated.add(
          v.climb.interpolate({ inputRange: [0, 1], outputRange: [side * W * 0.42, side * W * 0.08] }),
          v.part.interpolate({ inputRange: [0, 1], outputRange: [0, side * W * 0.95] }),
        ),
      },
      // Close up the banks loom large; as the camera climbs they settle below it.
      { scale: Animated.add(v.climb.interpolate({ inputRange: [0, 1], outputRange: [1.35, 1] }), v.part.interpolate({ inputRange: [0, 1], outputRange: [0, 0.25] })) },
    ],
  });
  const wisp = (top: number, from: number, to: number, opacity: number, scale: number) => ({
    position: 'absolute' as const,
    top,
    left: 0,
    width: 1600 * scale,
    height: 500 * scale,
    opacity: Animated.multiply(opacity, v.part.interpolate({ inputRange: [0, 0.6], outputRange: [1, 0], extrapolate: 'clamp' })),
    // Fast while the camera is low, then a slow drift once it has climbed.
    transform: [
      {
        translateX: Animated.add(
          v.drift.interpolate({ inputRange: [0, 1], outputRange: [from, to] }),
          v.climb.interpolate({ inputRange: [0, 1], outputRange: [W * 1.1, 0] }),
        ),
      },
    ],
  });

  return (
    <Pressable onPress={skip} accessibilityRole="button" accessibilityLabel="TERRAVA" style={StyleSheet.absoluteFill}>
      {/* The sky and the land beneath: this whole layer is the curtain that lifts. */}
      <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: 0, height: H + TAIL }, rise]}>
        <Svg width={W} height={H + TAIL} style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={SKY_TOP} />
              <Stop offset={String((H * 0.45) / (H + TAIL))} stopColor={SKY_MID} />
              <Stop offset={String(H / (H + TAIL))} stopColor={SKY_LOW} />
              <Stop offset="1" stopColor={SKY_LOW} stopOpacity={0} />
            </LinearGradient>
            {/* Last light of the day, low over the delta */}
            <RadialGradient id="glow" cx="50%" cy={String((mapTop + mapH * 0.55) / (H + TAIL))} rx="85%" ry="45%">
              <Stop offset="0" stopColor={colors.lime} stopOpacity={0.16} />
              <Stop offset="0.5" stopColor={colors.teal} stopOpacity={0.12} />
              <Stop offset="1" stopColor={colors.teal} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width={W} height={H + TAIL} fill="url(#sky)" />
          <Rect x="0" y="0" width={W} height={H + TAIL} fill="url(#glow)" />
        </Svg>

        {/* Bangladesh, drawn by the pen as the camera rides along, then seen whole */}
        <Svg width={W} height={H} style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id="land" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.lime} stopOpacity={0.1} />
              <Stop offset="1" stopColor={colors.teal} stopOpacity={0.26} />
            </LinearGradient>
            <ClipPath id="bd">
              <Path d={map.outline} />
            </ClipPath>
          </Defs>
          <AnimatedG translateX={cam.tx} translateY={cam.ty} scale={cam.S}>
            <AnimatedPath d={map.outline} fill="url(#land)" fillOpacity={v.land} />
            <G clipPath="url(#bd)">
              <AnimatedPath
                d={map.rivers}
                fill="none"
                stroke="#6FC7B4"
                strokeOpacity={0.55}
                strokeWidth={1.6}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={`${RIVERS_LEN} ${RIVERS_LEN}`}
                strokeDashoffset={v.rivers.interpolate({ inputRange: [0, 1], outputRange: [RIVERS_LEN, 0] })}
              />
            </G>
            {/* Islands of the coast surface with the land */}
            <AnimatedPath d={pen.islands} fill="none" stroke={colors.lime} strokeWidth={3.2} strokeLinejoin="round" strokeOpacity={v.land} />
            {/* The line itself */}
            <AnimatedPath
              d={pen.main}
              fill="none"
              stroke={colors.lime}
              strokeWidth={4.2}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={`${LINE} ${LINE}`}
              strokeDashoffset={v.pen.interpolate({ inputRange: [0, 1], outputRange: [LINE, 0] })}
            />
            {/* Comet: a brighter stretch just behind the nib, with a soft halo */}
            <AnimatedPath
              d={pen.main}
              fill="none"
              stroke={colors.lime}
              strokeOpacity={v.pen.interpolate({ inputRange: [0, 0.96, 1], outputRange: [0.22, 0.22, 0] })}
              strokeWidth={16}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={`${TRAIL} ${LINE * 2}`}
              strokeDashoffset={v.pen.interpolate({ inputRange: [0, 1], outputRange: [TRAIL, TRAIL - LINE] })}
            />
            <AnimatedPath
              d={pen.main}
              fill="none"
              stroke="#F4FFC8"
              strokeOpacity={v.pen.interpolate({ inputRange: [0, 0.96, 1], outputRange: [0.95, 0.95, 0] })}
              strokeWidth={5.4}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={`${TRAIL} ${LINE * 2}`}
              strokeDashoffset={v.pen.interpolate({ inputRange: [0, 1], outputRange: [TRAIL, TRAIL - LINE] })}
            />
            {/* The nib */}
            <AnimatedCircle cx={cam.penX} cy={cam.penY} r={11} fill={colors.lime} fillOpacity={v.pen.interpolate({ inputRange: [0, 0.97, 1], outputRange: [0.25, 0.25, 0] })} />
            <AnimatedCircle cx={cam.penX} cy={cam.penY} r={4.6} fill="#FFFFFF" fillOpacity={v.pen.interpolate({ inputRange: [0, 0.97, 1], outputRange: [1, 1, 0] })} />
          </AnimatedG>
        </Svg>

        {/* Places people travel for, lighting up in turn once the country is whole */}
        {SPOTS.map((p, i) => {
          const B = mapW / map.W;
          const x = W / 2 + B * (p.x - map.W / 2);
          const y = mapTop + mapH / 2 + B * (p.y - map.H / 2);
          const t0 = i / (SPOTS.length + 1);
          const on = v.spots.interpolate({ inputRange: [t0, t0 + 0.25, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' });
          const left = p.x > map.W * 0.62;
          return (
            <Animated.View
              key={p.en}
              style={{
                position: 'absolute',
                left: left ? x - 160 + 4 : x - 4,
                top: y - 4,
                width: 160,
                flexDirection: left ? 'row-reverse' : 'row',
                alignItems: 'center',
                gap: 6,
                opacity: on,
                transform: [{ translateY: on.interpolate({ inputRange: [0, 1], outputRange: [4, 0] }) }],
              }}
            >
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#F4FFC8', shadowColor: colors.lime, shadowOpacity: 0.9, shadowRadius: 6, shadowOffset: { width: 0, height: 0 } }} />
              <Txt font="label" size={10.5} color="rgba(233,246,214,0.82)" style={{ letterSpacing: 0.6 }}>
                {lang === 'bn' ? p.bn : p.en.toUpperCase()}
              </Txt>
            </Animated.View>
          );
        })}

        {/* Where the nib is, in degrees: fades as the camera climbs away */}
        <Animated.View
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: H * 0.56 + 46,
            alignItems: 'center',
            opacity: v.pull.interpolate({ inputRange: [0, 0.35], outputRange: [1, 0], extrapolate: 'clamp' }),
          }}
        >
          <Txt font="label" size={12} color="rgba(233,246,214,0.75)" style={{ letterSpacing: 1.4 }}>
            {`${deg(coord.lat, ['উ', 'দ', 'N', 'S'])}   ${deg(coord.lng, ['পূ', 'প', 'E', 'W'])}`}
          </Txt>
        </Animated.View>
      </Animated.View>

      {/* Clouds drift over the land; they part sideways rather than lift. */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Animated.Image source={WISP} resizeMode="stretch" style={wisp(H * 0.2, -W * 1.1, -W * 0.55, 0.55, 0.9)} />
        <Animated.Image source={CLOUD_LEFT} resizeMode="stretch" style={bank(-1)} />
        <Animated.Image source={CLOUD_RIGHT} resizeMode="stretch" style={bank(1)} />
        <Animated.Image source={WISP} resizeMode="stretch" style={wisp(H * 0.74, -W * 0.3, -W * 1.4, 0.8, 1.2)} />
      </View>

      {/* Title: rides the curtain up, above the clouds so it always reads. */}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, right: 0, top: H * 0.15, alignItems: 'center' }, rise]}>
        <Animated.View
          style={{
            opacity: v.mark.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }),
            transform: [
              { translateY: v.mark.interpolate({ inputRange: [0, 1], outputRange: [-26, 0] }) },
              { scale: v.mark.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1] }) },
            ],
          }}
        >
          <View style={{ position: 'absolute', top: 7, left: 0, width: 96, height: 96, borderRadius: 28, backgroundColor: colors.limeDark }} />
          <View style={{ width: 96, height: 96, borderRadius: 28, overflow: 'hidden', backgroundColor: '#E0E83A' }}>
            <Image
              source={require('../../assets/brand/terrava-icon.webp')}
              style={{ width: 96, height: 96, transform: [{ scale: 1.05 }] }}
              contentFit="cover"
              accessibilityLabel="TERRAVA"
            />
          </View>
        </Animated.View>

        <View style={{ marginTop: 26, overflow: 'hidden', paddingVertical: 4 }}>
          <Animated.View
            style={{
              opacity: v.word,
              transform: [{ translateY: v.word.interpolate({ inputRange: [0, 1], outputRange: [48, 0] }) }],
            }}
          >
            <Image
              source={require('../../assets/brand/terrava-wordmark.png')}
              style={{ width: 220, height: 55 }}
              contentFit="contain"
              tintColor={colors.white}
              accessibilityLabel="TERRAVA"
            />
          </Animated.View>
        </View>

        <Animated.View
          style={{
            marginTop: 14,
            opacity: v.tag,
            transform: [{ translateY: v.tag.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }],
          }}
        >
          <Txt size={18} weight={500} color="#CFE3D9" align="center">
            {t('ঘুরে আসুন, নিশ্চিন্তে')}
          </Txt>
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}
