/**
 * S18 group emergency alert, as in `TERRAVA App v3.dc.html`: shown to every
 * member when someone in the group presses SOS. Last GPS position, open it in
 * maps, call the member (if they shared a number), and 999.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Easing, Linking, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CloseIcon, PhoneIcon, PinIcon, SirenIcon } from '@/components/icons';
import { Txt } from '@/components/Txt';
import { Avatar, Button3D } from '@/components/ui';
import { timeAgo, toBanglaDigits, useT } from '@/i18n';
import { useGroup, useSosEvent } from '@/services/groups';
import { colors } from '@/theme/tokens';

function Ring({ delay }: { delay: number }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([Animated.delay(delay), Animated.timing(v, { toValue: 1, duration: 2100, easing: Easing.out(Easing.quad), useNativeDriver: true })]));
    loop.start();
    return () => loop.stop();
  }, [v, delay]);
  return (
    <Animated.View
      style={{
        position: 'absolute',
        width: 120,
        height: 120,
        borderRadius: 60,
        backgroundColor: colors.surface,
        opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0] }),
        transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 2.3] }) }],
      }}
    />
  );
}

export default function GroupSos() {
  const { t, lang } = useT();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const ev = useSosEvent(id);
  const group = useGroup(ev.data?.trip_id ?? undefined);
  const e = ev.data;
  const who = group.data?.members.find((m) => m.userId === e?.user_id);
  const coord = (v: number, pos: string, neg: string) => {
    const s = `${Math.abs(v).toFixed(2)}° ${v >= 0 ? pos : neg}`;
    return lang === 'bn' ? toBanglaDigits(s) : s;
  };
  const ended = e && e.status !== 'active';

  function openMap() {
    if (e?.lat == null || e.lng == null) return;
    const q = `${e.lat},${e.lng}`;
    void Linking.openURL(Platform.OS === 'ios' ? `http://maps.apple.com/?ll=${q}&q=SOS` : `geo:${q}?q=${q}(SOS)`);
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.ink }}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 470 + insets.top - 44, backgroundColor: ended ? '#3F4247' : colors.red, borderBottomLeftRadius: 40, borderBottomRightRadius: 40 }} />
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 18, paddingHorizontal: 22, paddingBottom: insets.bottom + 30, gap: 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <SirenIcon size={22} color={colors.white} />
          <Txt size={16} weight={600} color={colors.white} numberOfLines={1} style={{ flex: 1 }}>
            {`${t('গ্রুপ জরুরি সতর্কতা')}${group.data ? ` · ${group.data.title}` : ''}`}
          </Txt>
          <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel={t('বন্ধ করুন')} hitSlop={10}>
            <CloseIcon size={24} color={colors.white} />
          </Pressable>
        </View>

        <View style={{ height: 170, alignItems: 'center', justifyContent: 'center' }}>
          {!ended ? (
            <>
              <Ring delay={0} />
              <Ring delay={700} />
              <Ring delay={1400} />
            </>
          ) : null}
          <Avatar id={who?.avatar ?? 'av-1'} diameter={120} ring={colors.white} />
        </View>

        <View style={{ gap: 6, alignItems: 'center' }}>
          <Txt size={30} weight={700} color={colors.white} align="center">
            {ended ? t('জরুরি সতর্কতা শেষ হয়েছে।') : t('একজন সদস্য জরুরি সহায়তা চেয়েছেন।')}
          </Txt>
          <Txt size={18} color="#FFE1DA" align="center">
            {[who?.name, e ? timeAgo(e.created_at, lang) : null].filter(Boolean).join(' · ')}
          </Txt>
        </View>

        <View style={{ marginTop: 20, gap: 14 }}>
          <View style={{ backgroundColor: '#1E2024', borderRadius: 24, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: '#2C1416', alignItems: 'center', justifyContent: 'center' }}>
              <PinIcon size={24} color={colors.red} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt size={15} color={colors.text5}>
                {t('লোকেশন')}
              </Txt>
              <Txt size={17} weight={700} color={colors.white}>
                {t('সর্বশেষ প্রাপ্ত GPS অবস্থান')}
              </Txt>
              <Txt size={14.5} color="#C9CBCF">
                {e?.lat != null && e.lng != null
                  ? `${coord(e.lat, lang === 'bn' ? 'উ' : 'N', lang === 'bn' ? 'দ' : 'S')}, ${coord(e.lng, lang === 'bn' ? 'পূ' : 'E', lang === 'bn' ? 'প' : 'W')}`
                  : t('অবস্থান পাওয়া যায়নি')}
              </Txt>
            </View>
          </View>

          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Button3D label={t('লোকেশন দেখুন')} icon={PinIcon} tone="white" fontSize={16} style={{ flex: 1 }} disabled={e?.lat == null} onPress={openMap} />
            <Button3D label={t('কল করুন')} icon={PhoneIcon} tone="red" fontSize={16} style={{ flex: 1 }} disabled={!who?.phone} onPress={() => Linking.openURL(`tel:${who?.phone}`)} />
          </View>
          <Button3D label={t('৯৯৯-এ কল করুন')} icon={SirenIcon} tone="ink" height={54} fontSize={17} onPress={() => Linking.openURL('tel:999')} />

          <Txt size={14.5} color={colors.text5} align="center">
            {who && !who.phone ? `${t('এই সদস্য গ্রুপে ফোন নম্বর শেয়ার করেননি।')} ` : ''}
            {t('গ্রুপের সব সদস্যকে দ্রুত জরুরি নোটিফিকেশন পাঠানো হয়েছে। ইন্টারনেট ও ডিভাইসের সংযোগের ওপর পৌঁছানোর সময় নির্ভর করে।')}
          </Txt>
        </View>
      </ScrollView>
    </View>
  );
}
