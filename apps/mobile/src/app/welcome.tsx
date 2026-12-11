/**
 * S01 Splash, matched to `TERRAVA App v3.dc.html` #S01 and its playSplash():
 * three lime rings pulse out, the logo tile bounces in with a rotation, the
 * Melons-style wordmark (an image, tinted white) rises, the tagline fades up
 * and the progress bar fills. Tap replays. Then → onboarding.
 */
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Txt } from '@/components/Txt';
import { useT } from '@/i18n';
import { colors } from '@/theme/tokens';

const E = Easing.bezier(0.2, 0.8, 0.2, 1);
const RINGS = [0, 1, 2];

export default function Welcome() {
  const { t } = useT();
  const insets = useSafeAreaInsets();
  const [v] = useState(() => ({
    rings: RINGS.map(() => new Animated.Value(0)),
    mark: new Animated.Value(0),
    word: new Animated.Value(0),
    tag: new Animated.Value(0),
    bar: new Animated.Value(0),
  }));

  const play = useCallback(
    (onDone?: () => void) => {
      [...v.rings, v.mark, v.word, v.tag, v.bar].forEach((a) => a.setValue(0));
      const timing = (a: Animated.Value, duration: number, delay: number, easing = E) =>
        Animated.timing(a, { toValue: 1, duration, delay, easing, useNativeDriver: a !== v.bar });
      Animated.parallel([
        ...v.rings.map((r, i) => timing(r, 2400, 500 + i * 340)),
        timing(v.mark, 850, 200),
        timing(v.word, 650, 980),
        timing(v.tag, 700, 1550),
        timing(v.bar, 2600, 400, Easing.bezier(0.6, 0, 0.2, 1)),
      ]).start(({ finished }) => finished && onDone?.());
    },
    [v],
  );

  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (cancelled) return;
      if (reduce) router.replace('/onboarding');
      else play(() => router.replace('/onboarding'));
    });
    return () => {
      cancelled = true;
    };
  }, [play]);

  return (
    <Pressable
      onPress={() => play(() => router.replace('/onboarding'))}
      accessibilityRole="button"
      accessibilityLabel="TERRAVA"
      style={{ flex: 1, backgroundColor: colors.ink, overflow: 'hidden' }}
    >
      {/* Rings: 340px, centred at 45% of the height */}
      <View style={{ position: 'absolute', left: 0, right: 0, top: '45%', alignItems: 'center' }} pointerEvents="none">
        {v.rings.map((r, i) => (
          <Animated.View
            key={i}
            style={{
              position: 'absolute',
              top: -170,
              width: 340,
              height: 340,
              borderRadius: 170,
              borderWidth: 2,
              borderColor: colors.lime,
              opacity: r.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.55, 0] }),
              transform: [{ scale: r.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1.7] }) }],
            }}
          />
        ))}
      </View>

      {/* Mark, wordmark and tagline, gap 28, centred on the 45% line */}
      <View style={{ position: 'absolute', left: 0, right: 0, top: '45%', alignItems: 'center', transform: [{ translateY: -132 }] }}>
        <Animated.View
          style={{
            transform: [
              { scale: v.mark.interpolate({ inputRange: [0, 0.62, 1], outputRange: [0, 1.12, 1] }) },
              { rotate: v.mark.interpolate({ inputRange: [0, 0.62, 1], outputRange: ['-24deg', '6deg', '0deg'] }) },
            ],
          }}
        >
          {/* box-shadow: 0 9px 0 #93A92B */}
          <View style={{ position: 'absolute', top: 9, left: 0, width: 132, height: 132, borderRadius: 38, backgroundColor: colors.limeDark }} />
          <View style={{ width: 132, height: 132, borderRadius: 38, overflow: 'hidden', backgroundColor: '#E0E83A' }}>
            <Image
              source={require('../../assets/brand/terrava-icon.webp')}
              style={{ width: 132, height: 132, transform: [{ scale: 1.05 }] }}
              contentFit="cover"
              accessibilityLabel="TERRAVA"
            />
          </View>
        </Animated.View>

        <View style={{ marginTop: 28, overflow: 'hidden', paddingVertical: 6 }}>
          <Animated.View
            style={{
              opacity: v.word,
              transform: [{ translateY: v.word.interpolate({ inputRange: [0, 1], outputRange: [55, 0] }) }],
            }}
          >
            <Image
              source={require('../../assets/brand/terrava-wordmark.png')}
              style={{ width: 209, height: 52 }}
              contentFit="contain"
              tintColor={colors.white}
              accessibilityLabel="TERRAVA"
            />
          </Animated.View>
        </View>

        <Animated.View
          style={{
            marginTop: 22,
            opacity: v.tag,
            transform: [{ translateY: v.tag.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }],
          }}
        >
          <Txt size={19} weight={500} color="#B4B7BD">
            {t('ঘুরে আসুন, নিশ্চিন্তে')}
          </Txt>
        </Animated.View>
      </View>

      {/* Progress bar: 132 × 6, 72px above the bottom edge */}
      <View
        style={{
          position: 'absolute',
          bottom: Math.max(insets.bottom, 34) + 38,
          alignSelf: 'center',
          width: 132,
          height: 6,
          borderRadius: 99,
          backgroundColor: '#2C2E33',
          overflow: 'hidden',
        }}
      >
        <Animated.View
          style={{
            height: '100%',
            borderRadius: 99,
            backgroundColor: colors.lime,
            width: v.bar.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
          }}
        />
      </View>
    </Pressable>
  );
}
