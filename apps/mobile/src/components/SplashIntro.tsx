/**
 * Launch splash, a short film over the app on every start:
 *
 *  1. Dusk over Bangladesh. A deep-green sky, the country's border drawing itself in lime and its
 *     rivers following, while banks of cloud drift slowly across it.
 *  2. The mark settles in, then the TERRAVA wordmark rises, then the motto.
 *  3. The clouds part to either side, and the whole sky lifts away like a curtain to reveal the app.
 *
 * Clouds are soft generated textures (assets/splash); everything else is the real map data.
 * Reduce Motion skips the film.
 */
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { ClipPath, Defs, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { Txt } from './Txt';
import map from '@/data/bd-map.json';
import { useT } from '@/i18n';
import { colors } from '@/theme/tokens';

const AnimatedPath = Animated.createAnimatedComponent(Path);

const OUTLINE_LEN = 6300;
const RIVERS_LEN = 10200;
const SOFT = Easing.bezier(0.25, 0.1, 0.25, 1);
const OUT = Easing.bezier(0.2, 0.8, 0.2, 1);
const CURTAIN = Easing.bezier(0.7, 0, 0.25, 1);

const SKY_TOP = '#01130F';
const SKY_MID = '#03302A';
const SKY_LOW = colors.deepGreen;

const CLOUD_LEFT = require('../../assets/splash/cloud-left.webp');
const CLOUD_RIGHT = require('../../assets/splash/cloud-right.webp');
const WISP = require('../../assets/splash/cloud-wisp.webp');

export function SplashIntro({ onDone }: { onDone: () => void }) {
  const { t } = useT();
  const { width: W, height: H } = useWindowDimensions();
  const [v] = useState(() => ({
    drift: new Animated.Value(0), // 0→1 over the whole film: slow cloud drift + camera push
    open: new Animated.Value(0), // banks ease back from the centre as the title arrives
    border: new Animated.Value(0), // JS-driven (stroke dash)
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
      at(v.drift, 4600, 0, Easing.linear),
      at(v.open, 2600, 0, Easing.bezier(0.3, 0, 0.2, 1)),
      at(v.border, 2300, 150, Easing.bezier(0.45, 0, 0.2, 1), false),
      at(v.rivers, 2400, 900, SOFT, false),
      at(v.land, 1400, 1700, SOFT),
      at(v.mark, 1000, 700),
      at(v.word, 800, 1350),
      at(v.tag, 800, 1950),
      at(v.part, 1300, 3250, CURTAIN),
      at(v.lift, 1000, 3550, CURTAIN),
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
    [v.border, v.rivers, v.land, v.mark, v.word, v.tag].forEach((a) => {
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
          v.open.interpolate({ inputRange: [0, 1], outputRange: [-side * W * 0.34, side * W * 0.06] }),
          v.part.interpolate({ inputRange: [0, 1], outputRange: [0, side * W * 0.95] }),
        ),
      },
      { scale: v.part.interpolate({ inputRange: [0, 1], outputRange: [1, 1.25] }) },
    ],
  });
  const wisp = (top: number, from: number, to: number, opacity: number, scale: number) => ({
    position: 'absolute' as const,
    top,
    left: 0,
    width: 1600 * scale,
    height: 500 * scale,
    opacity: Animated.multiply(opacity, v.part.interpolate({ inputRange: [0, 0.6], outputRange: [1, 0], extrapolate: 'clamp' })),
    transform: [{ translateX: v.drift.interpolate({ inputRange: [0, 1], outputRange: [from, to] }) }],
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

        {/* Bangladesh, drawn as the camera drifts slowly in */}
        <Animated.View
          style={{
            position: 'absolute',
            top: mapTop,
            left: (W - mapW) / 2,
            width: mapW,
            height: mapH,
            transform: [
              { scale: v.drift.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1.04] }) },
              { translateY: v.drift.interpolate({ inputRange: [0, 1], outputRange: [16, -6] }) },
            ],
          }}
        >
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: v.land.interpolate({ inputRange: [0, 1], outputRange: [0, 1] }) }]}>
            <Svg width={mapW} height={mapH} viewBox={`0 0 ${map.W} ${map.H}`}>
              <Defs>
                <LinearGradient id="land" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={colors.lime} stopOpacity={0.1} />
                  <Stop offset="1" stopColor={colors.teal} stopOpacity={0.26} />
                </LinearGradient>
              </Defs>
              <Path d={map.outline} fill="url(#land)" />
            </Svg>
          </Animated.View>
          <Svg width={mapW} height={mapH} viewBox={`0 0 ${map.W} ${map.H}`} style={StyleSheet.absoluteFill}>
            <Defs>
              <ClipPath id="bd">
                <Path d={map.outline} />
              </ClipPath>
            </Defs>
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
            <AnimatedPath
              d={map.outline}
              fill="none"
              stroke={colors.lime}
              strokeWidth={2.6}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={`${OUTLINE_LEN} ${OUTLINE_LEN}`}
              strokeDashoffset={v.border.interpolate({ inputRange: [0, 1], outputRange: [OUTLINE_LEN, 0] })}
            />
          </Svg>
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
