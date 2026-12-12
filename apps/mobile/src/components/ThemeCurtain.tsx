/**
 * The appearance switch as a moment, not a flicker. The screen is photographed as it was, the app
 * rebuilds itself in the new palette underneath, and the old picture is drawn away by a moving
 * horizon of lime light:
 *  - to dark, night falls: the horizon sinks from the top with the moon riding on it;
 *  - to light, day breaks: the horizon rises from the bottom with the sun.
 */
import { router } from 'expo-router';
import { Moon, Sun } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { endThemeTransition, useThemeTransition, type ThemeTransition } from '@/store/theme';
import { colors } from '@/theme/tokens';

const GLOW = 180;

export function ThemeCurtain() {
  const t = useThemeTransition((s) => s.t);
  if (!t) return null;
  return <Curtain key={t.id} t={t} />;
}

function Curtain({ t }: { t: ThemeTransition }) {
  const { width: W, height: H } = useWindowDimensions();
  const [p] = useState(() => new Animated.Value(0));
  const night = t.to === 'dark';

  useEffect(() => {
    // The app has just been rebuilt in the new palette: bring the person back to Settings,
    // give the screen a moment to draw, then pull the old picture away.
    const nav = setTimeout(() => router.navigate('/profile'), 60);
    const run = Animated.timing(p, { toValue: 1, duration: 1350, delay: 380, easing: Easing.bezier(0.65, 0, 0.35, 1), useNativeDriver: true });
    run.start(() => endThemeTransition());
    return () => {
      clearTimeout(nav);
      run.stop();
    };
  }, [p]);

  // Where the horizon is, from the top of the screen.
  const edge = p.interpolate({ inputRange: [0, 1], outputRange: night ? [0, H + GLOW] : [H, -GLOW] });
  const minus = Animated.multiply(edge, -1);
  // The old picture stays fixed on screen while its frame slides: below the horizon at night, above it at daybreak.
  const frameShift = night ? edge : Animated.add(edge, -H);
  const imageShift = night ? minus : Animated.add(minus, H);
  const oldPaper = night ? '#F5F4EF' : '#081613';
  const Icon = night ? Moon : Sun;

  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 300 }]} pointerEvents="auto">
      <Animated.View style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, overflow: 'hidden', transform: [{ translateY: frameShift }] }}>
        <Animated.View style={{ width: W, height: H, backgroundColor: oldPaper, transform: [{ translateY: imageShift }] }}>
          {t.uri ? <Image source={{ uri: t.uri }} style={{ width: W, height: H }} /> : null}
        </Animated.View>
      </Animated.View>

      {/* The horizon: lime light spilling into the new side, a bright line, the moon or sun riding it */}
      <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, top: night ? -GLOW : 0, width: W, height: GLOW, transform: [{ translateY: edge }] }}>
        <Svg width={W} height={GLOW}>
          <Defs>
            <LinearGradient id="horizon" x1="0" y1={night ? '1' : '0'} x2="0" y2={night ? '0' : '1'}>
              <Stop offset="0" stopColor={colors.lime} stopOpacity={night ? 0.42 : 0.55} />
              <Stop offset="0.35" stopColor={night ? colors.teal : colors.lime} stopOpacity={night ? 0.22 : 0.18} />
              <Stop offset="1" stopColor={night ? colors.deepGreen : colors.lime} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width={W} height={GLOW} fill="url(#horizon)" />
          <Rect x="0" y={night ? GLOW - 2 : 0} width={W} height={2} fill={colors.lime} />
        </Svg>
        <View style={{ position: 'absolute', alignSelf: 'center', top: night ? GLOW - 44 : 14 }}>
          <Icon size={30} color={night ? colors.lime : colors.deepGreen} fill={night ? colors.lime : 'none'} strokeWidth={2} />
        </View>
      </Animated.View>
    </View>
  );
}
