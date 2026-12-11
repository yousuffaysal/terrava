/**
 * S01 Splash. Handoff §2 Motion: lime rings pulse out, logo scales in with a
 * rotation, wordmark letters rise one by one, tagline fades up, progress bar
 * fills (~2.6 s). Tap replays. Then → onboarding.
 */
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Txt } from '@/components/Txt';
import { useT } from '@/i18n';
import { colors } from '@/theme/tokens';

const WORD = 'TERRAVA'.split('');
const ease = Easing.bezier(0.2, 0.8, 0.2, 1);

export default function Welcome() {
  const { t } = useT();
  const insets = useSafeAreaInsets();
  const [v] = useState(() => ({
    ring: new Animated.Value(0),
    logo: new Animated.Value(0),
    letters: WORD.map(() => new Animated.Value(0)),
    tagline: new Animated.Value(0),
    bar: new Animated.Value(0),
  }));

  const play = useCallback(
    (onDone?: () => void) => {
      [v.ring, v.logo, v.tagline, v.bar, ...v.letters].forEach((a) => a.setValue(0));
      Animated.loop(Animated.timing(v.ring, { toValue: 1, duration: 1400, easing: Easing.out(Easing.quad), useNativeDriver: true })).start();
      Animated.parallel([
        Animated.timing(v.logo, { toValue: 1, duration: 700, easing: ease, useNativeDriver: true }),
        Animated.stagger(
          70,
          v.letters.map((l) => Animated.timing(l, { toValue: 1, duration: 420, delay: 600, easing: ease, useNativeDriver: true })),
        ),
        Animated.timing(v.tagline, { toValue: 1, duration: 500, delay: 1500, easing: ease, useNativeDriver: true }),
        Animated.timing(v.bar, { toValue: 1, duration: 2600, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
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

  const ringScale = v.ring.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.6] });
  const ringOpacity = v.ring.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] });

  return (
    <Pressable
      onPress={() => play(() => router.replace('/onboarding'))}
      accessibilityRole="button"
      accessibilityLabel="TERRAVA"
      style={{ flex: 1, backgroundColor: colors.dark, alignItems: 'center', justifyContent: 'center' }}
    >
      <View style={{ alignItems: 'center', justifyContent: 'center', width: 220, height: 220 }}>
        <Animated.View
          style={{
            position: 'absolute',
            width: 200,
            height: 200,
            borderRadius: 100,
            borderWidth: 3,
            borderColor: colors.lime,
            opacity: ringOpacity,
            transform: [{ scale: ringScale }],
          }}
        />
        <Animated.View
          style={{
            opacity: v.logo,
            transform: [
              { scale: v.logo.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) },
              { rotate: v.logo.interpolate({ inputRange: [0, 1], outputRange: ['-25deg', '0deg'] }) },
            ],
          }}
        >
          <Image source={require('../../assets/brand/terrava-icon.webp')} style={{ width: 120, height: 120, borderRadius: 30 }} />
        </Animated.View>
      </View>

      <View style={{ flexDirection: 'row', marginTop: 18 }}>
        {WORD.map((ch, i) => (
          <Animated.View
            key={i}
            style={{
              opacity: v.letters[i],
              transform: [{ translateY: v.letters[i].interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }],
            }}
          >
            <Txt font="label" size={40} weight={800} color={colors.white} style={{ letterSpacing: 2 }}>
              {ch}
            </Txt>
          </Animated.View>
        ))}
      </View>

      <Animated.View
        style={{
          opacity: v.tagline,
          transform: [{ translateY: v.tagline.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }],
        }}
      >
        <Txt size={18} color={colors.lime} style={{ marginTop: 6 }}>
          {t('ঘুরে আসুন, নিশ্চিন্তে')}
        </Txt>
      </Animated.View>

      <View
        style={{
          position: 'absolute',
          bottom: insets.bottom + 48,
          width: 140,
          height: 4,
          borderRadius: 2,
          backgroundColor: colors.darkRaised,
          overflow: 'hidden',
        }}
      >
        <Animated.View
          style={{
            height: '100%',
            backgroundColor: colors.lime,
            width: v.bar.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
          }}
        />
      </View>
    </Pressable>
  );
}
