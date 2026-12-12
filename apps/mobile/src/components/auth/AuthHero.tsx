/**
 * Animated hero for sign-in / create account: a teal "map" panel with slowly
 * drifting contour lines, a dashed route that a lime traveller pin walks along,
 * and bobbing destination stamps. In the "sent" step the pin flies to the end
 * of the route and an envelope pops in. Everything runs on the native driver.
 */
import { Leaf, Mail, Mountain, Waves } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { Float, Pulse } from '@/components/motion';
import { Txt } from '@/components/Txt';
import { useT } from '@/i18n';
import { colors, radius } from '@/theme/tokens';

import { EASE, useReduceMotion } from './motion';

const STAMPS = [
  { label: 'পাহাড়', icon: Mountain, x: 0.07, y: 0.36, tilt: '-8deg' },
  { label: 'সমুদ্র', icon: Waves, x: 0.62, y: 0.27, tilt: '6deg' },
  { label: 'চা-বাগান', icon: Leaf, x: 0.5, y: 0.7, tilt: '-4deg' },
] as const;

/** Samples a cubic bezier so the pin can follow the same curve that is drawn. */
function sampleCurve(w: number, h: number, n = 16) {
  const p0 = { x: w * 0.12, y: h * 0.86 };
  const p1 = { x: w * 0.42, y: h * 0.2 };
  const p2 = { x: w * 0.55, y: h * 1.05 };
  const p3 = { x: w * 0.88, y: h * 0.5 };
  const pts = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const u = 1 - t;
    return {
      x: u ** 3 * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t ** 3 * p3.x,
      y: u ** 3 * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t ** 3 * p3.y,
    };
  });
  const d = `M${p0.x},${p0.y} C${p1.x},${p1.y} ${p2.x},${p2.y} ${p3.x},${p3.y}`;
  return { pts, d };
}

function contour(cx: number, cy: number, r: number, wob: number, seed: number) {
  const n = 28;
  let d = '';
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = r + Math.sin(a * 3 + seed) * wob + Math.cos(a * 5 + seed * 2) * wob * 0.5;
    const x = cx + Math.cos(a) * k * 1.35;
    const y = cy + Math.sin(a) * k;
    d += `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`;
  }
  return d + 'Z';
}

export function AuthHero({ height, top, sent }: { height: number; top: number; sent: boolean }) {
  const { t } = useT();
  const { width: w } = useWindowDimensions();
  const reduce = useReduceMotion();
  const area = height - top;
  const { pts, d } = useMemo(() => sampleCurve(w, area), [w, area]);
  const rings = useMemo(
    () => [
      [w * 0.78, area * 0.62, 70, 7, 1],
      [w * 0.78, area * 0.62, 48, 6, 2],
      [w * 0.78, area * 0.62, 26, 4, 3],
      [w * 0.2, area * 0.25, 60, 8, 4],
      [w * 0.2, area * 0.25, 36, 5, 5],
    ],
    [w, area],
  );

  const [walk] = useState(() => new Animated.Value(0));
  const [drift] = useState(() => new Animated.Value(0));
  const [mail] = useState(() => new Animated.Value(0));

  // The traveller walks the route (and back), forever, until the email is sent.
  useEffect(() => {
    if (reduce) return void walk.setValue(sent ? 1 : 0.35);
    if (sent) {
      const a = Animated.timing(walk, { toValue: 1, duration: 900, easing: EASE, useNativeDriver: true });
      a.start();
      return () => a.stop();
    }
    walk.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(walk, { toValue: 1, duration: 5200, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }),
        Animated.delay(500),
        Animated.timing(walk, { toValue: 0, duration: 5200, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }),
        Animated.delay(500),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [walk, sent, reduce]);

  useEffect(() => {
    if (reduce) return;
    const loop = Animated.loop(Animated.timing(drift, { toValue: 1, duration: 14000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [drift, reduce]);

  useEffect(() => {
    const a = reduce
      ? Animated.timing(mail, { toValue: sent ? 1 : 0, duration: 0, useNativeDriver: true })
      : Animated.spring(mail, { toValue: sent ? 1 : 0, delay: sent ? 650 : 0, useNativeDriver: true, speed: 9, bounciness: 12 });
    a.start();
    return () => a.stop();
  }, [mail, sent, reduce]);

  const input = pts.map((_, i) => i / (pts.length - 1));
  const pinX = walk.interpolate({ inputRange: input, outputRange: pts.map((p) => p.x - 22) });
  const pinY = walk.interpolate({ inputRange: input, outputRange: pts.map((p) => p.y - 22) });
  const end = pts[pts.length - 1];

  return (
    <View style={{ height, backgroundColor: colors.teal, borderBottomLeftRadius: radius.panel, borderBottomRightRadius: radius.panel, overflow: 'hidden' }}>
      {/* Blobs */}
      <View style={{ position: 'absolute', width: 260, height: 260, borderRadius: 130, backgroundColor: colors.deepGreen, left: -90, top: -60, opacity: 0.8 }} />
      <View style={{ position: 'absolute', width: 200, height: 200, borderRadius: 100, backgroundColor: colors.lime, right: -70, bottom: -90, opacity: 0.22 }} />

      <View style={{ position: 'absolute', left: 0, right: 0, top, bottom: 0 }}>
        {/* Drifting contour lines */}
        <Animated.View
          pointerEvents="none"
          style={{
            ...absFill,
            transform: [
              { translateX: drift.interpolate({ inputRange: [0, 0.5, 1], outputRange: [-10, 12, -10] }) },
              { translateY: drift.interpolate({ inputRange: [0, 0.5, 1], outputRange: [4, -6, 4] }) },
            ],
          }}
        >
          <Svg width={w} height={area}>
            {rings.map(([cx, cy, r, wob, seed], i) => (
              <Path key={i} d={contour(cx, cy, r, wob, seed)} stroke={colors.limeBright} strokeOpacity={0.22} strokeWidth={1.4} fill="none" />
            ))}
          </Svg>
        </Animated.View>

        {/* Route */}
        <Svg width={w} height={area} style={absFill} pointerEvents="none">
          <Path d={d} stroke="rgba(0,0,0,0.18)" strokeWidth={6} fill="none" strokeLinecap="round" />
          <Path d={d} stroke={colors.white} strokeOpacity={0.85} strokeWidth={3} strokeDasharray="2 10" strokeLinecap="round" fill="none" />
          <Circle cx={pts[0].x} cy={pts[0].y} r={7} fill={colors.white} />
          <Circle cx={pts[0].x} cy={pts[0].y} r={3} fill={colors.teal} />
          <Circle cx={end.x} cy={end.y} r={11} fill={colors.lime} stroke={colors.white} strokeWidth={3} />
        </Svg>

        {/* Destination stamps */}
        {STAMPS.map((s, i) => (
          <Float key={s.label} index={i} style={{ position: 'absolute', left: w * s.x, top: area * s.y, transform: [{ rotate: s.tilt }] }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                paddingHorizontal: 12,
                height: 34,
                borderRadius: 17,
                backgroundColor: 'rgba(255,255,255,0.94)',
                borderBottomWidth: 3,
                borderBottomColor: 'rgba(0,0,0,0.18)',
              }}
            >
              <s.icon size={15} color={colors.teal} strokeWidth={2.4} />
              <Txt size={14} weight={700}>
                {t(s.label)}
              </Txt>
            </View>
          </Float>
        ))}

        {/* Traveller pin */}
        <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: 44, height: 44, transform: [{ translateX: pinX }, { translateY: pinY }] }}>
          <Pulse style={{ position: 'absolute', width: 44, height: 44, borderRadius: 22, backgroundColor: colors.lime }} />
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: colors.lime,
              borderWidth: 4,
              borderColor: colors.white,
              alignItems: 'center',
              justifyContent: 'center',
              shadowColor: '#000',
              shadowOpacity: 0.25,
              shadowRadius: 10,
              shadowOffset: { width: 0, height: 5 },
              elevation: 6,
            }}
          >
            <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: colors.ink }} />
          </View>
        </Animated.View>

        {/* Envelope that lands at the destination once the code is sent */}
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: end.x - 34,
            top: end.y - 86,
            opacity: mail,
            transform: [
              { scale: mail.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) },
              { rotate: mail.interpolate({ inputRange: [0, 1], outputRange: ['-25deg', '-6deg'] }) },
            ],
          }}
        >
          <View
            style={{
              width: 68,
              height: 56,
              borderRadius: 16,
              backgroundColor: colors.surface,
              borderBottomWidth: 5,
              borderBottomColor: colors.borderStrong,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Mail size={30} color={colors.teal} strokeWidth={2.3} />
            <View
              style={{ position: 'absolute', right: -6, top: -6, width: 20, height: 20, borderRadius: 10, backgroundColor: colors.red, borderWidth: 3, borderColor: colors.white }}
            />
          </View>
        </Animated.View>
      </View>
    </View>
  );
}

const absFill = { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 } as const;
