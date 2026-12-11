/**
 * S10 SOS. Handoff §6: SOS needs a slide, never a single tap, and must be
 * cancellable after sending.
 *
 * DEMO ONLY: this screen does not dial 999 or share location yet. The real
 * flow (TRD §4.11) persists an sos_event, opens the dialer and notifies
 * trusted contacts via an Edge Function. Do not ship this as a working SOS.
 */
import { router } from 'expo-router';
import { ChevronLeft, MapPin, Phone, Siren } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SLIDER_SOS, SlideToConfirm } from '@/components/SlideToConfirm';
import { Txt } from '@/components/Txt';
import { Avatar, AvatarStack, IconButton } from '@/components/ui';
import { sosContacts, sosLocation } from '@/data/demo';
import { useT } from '@/i18n';
import { colors, radius, space } from '@/theme/tokens';

export default function Sos() {
  const { t } = useT();
  const insets = useSafeAreaInsets();
  const [sent, setSent] = useState(false);
  const send = useCallback(() => setSent(true), []);

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors.darkBg,
        paddingTop: insets.top + space.screenTop,
        paddingBottom: insets.bottom + 20,
        paddingHorizontal: space.screenX,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <IconButton icon={ChevronLeft} dark label={t('ফিরে যান')} onPress={() => router.back()} />
        <Txt size={20} weight={700} color={colors.white} align="center" style={{ flex: 1, marginRight: 48 }}>
          {t('জরুরি সহায়তা')}
        </Txt>
      </View>

      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <SosOrb active={sent} />
      </View>

      {sent ? (
        <View style={{ gap: 14 }}>
          <View style={{ alignItems: 'center', gap: 4 }}>
            <Txt size={24} weight={800} color={colors.white}>
              {t('SOS পাঠানো হয়েছে')}
            </Txt>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Phone size={16} color={colors.red} />
              <Txt size={16} weight={600} color={colors.red}>
                {t('৯৯৯-এ কল হচ্ছে…')}
              </Txt>
            </View>
          </View>
          <View style={{ backgroundColor: colors.dark, borderRadius: radius.lg, padding: 8 }}>
            {sosContacts.map((c) => (
              <View key={c.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8 }}>
                <Avatar id={c.avatar} diameter={40} />
                <Txt size={16} weight={700} color={colors.white} style={{ flex: 1 }}>
                  {t(c.name)}
                </Txt>
                <Txt size={13} weight={600} color={colors.lime}>
                  {t('লোকেশন দেখছেন')}
                </Txt>
              </View>
            ))}
          </View>
          <Pressable
            onPress={() => setSent(false)}
            accessibilityRole="button"
            style={{
              minHeight: 56,
              borderRadius: radius.pill,
              borderWidth: 2,
              borderColor: colors.darkRaised,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Txt size={16} weight={700} color={colors.white}>
              {t('ভুল করে চাপা পড়েছে, বাতিল করুন')}
            </Txt>
          </Pressable>
        </View>
      ) : (
        <View style={{ gap: 18 }}>
          <Txt size={17} color={colors.text5} align="center">
            {t('স্লাইড করলে ৯৯৯-এ কল যাবে এবং নিচের ৩ জন আপনার লাইভ লোকেশন পাবেন।')}
          </Txt>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              backgroundColor: colors.dark,
              borderRadius: radius.lg,
              padding: 14,
            }}
          >
            <AvatarStack ids={sosContacts.map((c) => c.avatar)} ring={colors.dark} />
            <Txt size={16} weight={700} color={colors.white} style={{ flex: 1 }}>
              {sosContacts.map((c) => t(c.name)).join(', ')}
            </Txt>
            <Pressable accessibilityRole="button" hitSlop={10}>
              <Txt size={16} weight={700} color={colors.lime}>
                {t('বদলান')}
              </Txt>
            </Pressable>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
            <MapPin size={16} color={colors.text4} />
            <Txt size={14} color={colors.text4}>
              {t(sosLocation)}
            </Txt>
          </View>
          <SlideToConfirm label={t('স্লাইড করে SOS পাঠান')} icon={Phone} onConfirm={send} palette={SLIDER_SOS} />
        </View>
      )}
    </View>
  );
}

function SosOrb({ active }: { active: boolean }) {
  const [pulse] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(pulse, {
        toValue: 1,
        duration: active ? 1100 : 2200,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    );
    pulse.setValue(0);
    loop.start();
    return () => loop.stop();
  }, [active, pulse]);

  const ringScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.75, 1.15] });
  const ringOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] });

  return (
    <View style={{ width: 300, height: 300, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View
        style={{
          position: 'absolute',
          width: 300,
          height: 300,
          borderRadius: 150,
          backgroundColor: colors.red,
          opacity: ringOpacity,
          transform: [{ scale: ringScale }],
        }}
      />
      <View
        style={{
          position: 'absolute',
          width: 290,
          height: 290,
          borderRadius: 145,
          backgroundColor: colors.redDeep,
        }}
      />
      <View
        style={{
          width: 200,
          height: 200,
          borderRadius: 100,
          backgroundColor: colors.red,
          borderWidth: 6,
          borderColor: '#8E3236',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 4,
        }}
      >
        <Siren size={44} color={colors.white} strokeWidth={2.2} />
        <Txt font="label" size={44} weight={800} color={colors.white}>
          SOS
        </Txt>
      </View>
    </View>
  );
}
