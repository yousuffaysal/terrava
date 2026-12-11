/**
 * S02 Onboarding, matched to `TERRAVA App v3.dc.html` #S02: teal progress
 * bar, বাং/EN switch, skip, three illustrated slides that slide sideways
 * (750ms, cubic-bezier(.65,0,.35,1)), floating cards, and the dark
 * slide-to-continue control with a teal knob. Slide 1's suggestion is the
 * first in-season destination from the database.
 */
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { ArrowRight, Award, Bell, CalendarDays, Cloud, Flame, Globe, Mountain, ShieldCheck, Sun } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Animated, Easing, Pressable, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RoadIcon } from '@/components/icons';
import { Float, Nudge } from '@/components/motion';
import { SLIDER_ONBOARDING, SlideToConfirm } from '@/components/SlideToConfirm';
import { Txt } from '@/components/Txt';
import { destinationImages } from '@/data/images';
import { useLangStore, useT } from '@/i18n';
import { isInSeason, useDestinations } from '@/services/destinations';
import { colors } from '@/theme/tokens';
import { monthName } from '@/utils/dates';

const SLIDES = [
  { title: 'প্রতি মাসে নতুন গন্তব্য, আপনার পছন্দে', body: 'ঋতু, সরকারি ছুটি আর আগ্রহ মিলিয়ে সাজেশন। সাথে কম পরিচিত সুন্দর জায়গাও।' },
  { title: 'যাওয়ার আগে জেনে নিন পরিস্থিতি', body: 'আবহাওয়া, রাস্তা, দুর্যোগ ও স্বাস্থ্যঝুঁকি এক জায়গায়। জরুরি কিছু হলে সাথে সাথে নোটিফিকেশন।' },
  { title: 'প্রতিটি ভ্রমণ জমা থাকুক', body: 'ছবি, জেলার হিসাব, ব্যাজ আর উইশলিস্ট নিয়ে আপনার ডিজিটাল ট্রাভেল ডায়েরি।' },
];

const cardShadow = { shadowColor: colors.ink, shadowOpacity: 0.14, shadowRadius: 18, shadowOffset: { width: 0, height: 18 }, elevation: 8 };

export default function Onboarding() {
  const { t, lang } = useT();
  const setLang = useLangStore((s) => s.setLang);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [i, setI] = useState(0);
  const [shift] = useState(() => new Animated.Value(0));
  const [pct] = useState(() => new Animated.Value(1 / 3));
  const last = i === SLIDES.length - 1;
  const cw = width - 48; // content width (design: 354 of 402)

  useEffect(() => {
    Animated.timing(shift, { toValue: -i * width, duration: 750, easing: Easing.bezier(0.65, 0, 0.35, 1), useNativeDriver: true }).start();
    Animated.timing(pct, { toValue: (i + 1) / 3, duration: 600, easing: Easing.bezier(0.34, 1.35, 0.64, 1), useNativeDriver: false }).start();
  }, [i, width, shift, pct]);

  const next = useCallback(() => {
    if (last) router.replace('/preferences');
    else setI((x) => x + 1);
  }, [last]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper, overflow: 'hidden' }}>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 24, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Pressable onPress={() => setI(0)} style={{ flex: 1, height: 14, borderRadius: 99, backgroundColor: '#E1DFD7', overflow: 'hidden' }} accessibilityLabel={t('প্রথম স্লাইড')}>
          <Animated.View style={{ height: '100%', borderRadius: 99, backgroundColor: colors.teal, width: pct.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }), overflow: 'hidden' }}>
            <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 4, backgroundColor: 'rgba(0,0,0,0.1)' }} />
          </Animated.View>
        </Pressable>
        <View style={{ height: 36, padding: 3, borderRadius: 12, backgroundColor: colors.white, borderWidth: 2, borderColor: colors.border, flexDirection: 'row', gap: 2 }}>
          {(['bn', 'en'] as const).map((l) => (
            <Pressable
              key={l}
              onPress={() => setLang(l)}
              accessibilityRole="button"
              accessibilityState={{ selected: lang === l }}
              style={{ paddingHorizontal: 8, borderRadius: 8, justifyContent: 'center', backgroundColor: lang === l ? colors.teal : 'transparent' }}
            >
              <Txt size={13} weight={700} color={lang === l ? colors.limeBright : colors.text2}>
                {l === 'bn' ? 'বাং' : 'EN'}
              </Txt>
            </Pressable>
          ))}
        </View>
        <Pressable onPress={() => router.replace('/preferences')} accessibilityRole="button" hitSlop={12}>
          <Txt size={16} weight={600} color={colors.text2}>
            {t('এড়িয়ে যান')}
          </Txt>
        </Pressable>
      </View>

      <Animated.View style={{ marginTop: 26, flexDirection: 'row', width: width * 3, transform: [{ translateX: shift }] }}>
        {SLIDES.map((s, k) => (
          <View key={k} style={{ width, paddingHorizontal: 24, gap: 22 }}>
            <View style={{ height: 400 }}>{k === 0 ? <Suggestion cw={cw} /> : k === 1 ? <Situation cw={cw} /> : <Passport cw={cw} />}</View>
            <View style={{ gap: 12 }}>
              <Txt size={33} weight={700} style={{ lineHeight: lang === 'bn' ? 44 : 39 }}>
                {t(s.title)}
              </Txt>
              <Txt size={17.5} color={colors.text2} style={{ lineHeight: 26 }}>
                {t(s.body)}
              </Txt>
            </View>
          </View>
        ))}
      </Animated.View>

      <View style={{ position: 'absolute', left: 24, right: 24, bottom: Math.max(insets.bottom, 34) + 12 }}>
        <SlideToConfirm
          key={i}
          palette={SLIDER_ONBOARDING}
          icon={NudgedArrow}
          label={t(last ? 'স্লাইড করে শুরু করুন' : 'স্লাইড করে এগিয়ে যান')}
          onConfirm={next}
        />
      </View>
    </View>
  );
}

function NudgedArrow(props: { size?: number; color?: string; strokeWidth?: number }) {
  return (
    <Nudge>
      <ArrowRight {...props} />
    </Nudge>
  );
}

function Suggestion({ cw }: { cw: number }) {
  const { t, lang } = useT();
  const { data } = useDestinations();
  const month = new Date().getMonth();
  const pick = useMemo(() => data?.items.find((d) => isInSeason(d) && destinationImages[d.slug]) ?? data?.items.find((d) => d.slug === 'nilgiri'), [data]);
  const name = pick ? (pick.region ? `${pick.name[lang]}, ${pick.region[lang]}` : pick.name[lang]) : t('নীলগিরি, বান্দরবান');
  return (
    <>
      <Image
        source={(pick && destinationImages[pick.slug]) || require('../../assets/slots/ob-hero-1.webp')}
        style={{ position: 'absolute', left: 0, top: 0, width: cw, height: 390, borderRadius: 36 }}
        contentFit="cover"
      />
      <Float index={0} style={{ position: 'absolute', right: 16, top: 20 }}>
        <View style={{ position: 'absolute', top: 6, width: 66, height: 66, borderRadius: 22, backgroundColor: colors.deepGreen }} />
        <View style={{ width: 66, height: 66, borderRadius: 22, backgroundColor: colors.teal, alignItems: 'center', justifyContent: 'center' }}>
          <Mountain size={30} color={colors.limeBright} strokeWidth={2.2} />
        </View>
      </Float>
      <Float index={1} style={{ position: 'absolute', left: 14, bottom: 0 }}>
        <View style={[{ width: 264, backgroundColor: colors.white, borderWidth: 2, borderBottomWidth: 5, borderColor: colors.border, borderRadius: 24, paddingVertical: 14, paddingHorizontal: 16, flexDirection: 'row', gap: 12, alignItems: 'center' }, cardShadow]}>
          <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: colors.limeTint, alignItems: 'center', justifyContent: 'center' }}>
            <CalendarDays size={22} color={colors.ink} />
          </View>
          <View style={{ flex: 1, gap: 1 }}>
            <Txt size={14} color={colors.text2}>
              {lang === 'bn' ? `${monthName(month, 'bn')} মাসের সাজেশন` : `${monthName(month, 'en')} pick`}
            </Txt>
            <Txt size={18} weight={700} numberOfLines={1}>
              {name}
            </Txt>
            <Txt size={14} color={colors.text2} numberOfLines={1}>
              {pick ? pick.short[lang] : t('মেঘের উপর সূর্যোদয়')}
            </Txt>
          </View>
        </View>
      </Float>
    </>
  );
}

function Situation({ cw }: { cw: number }) {
  const { t } = useT();
  const days: [string, typeof Sun, string][] = [
    ['আজ', Sun, '২৫°'],
    ['কাল', Cloud, '২৪°'],
    ['শুক্র', Sun, '২৬°'],
  ];
  return (
    <>
      <View style={{ position: 'absolute', left: 0, top: 10, width: cw, height: 262, backgroundColor: colors.ink, borderRadius: 32, padding: 22, gap: 16 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View style={{ gap: 2, flex: 1 }}>
            <Txt size={15} color={colors.text5}>
              {t('সাজেক ভ্যালি')}
            </Txt>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: '#5BD08A' }} />
              <Txt size={26} weight={700} color={colors.white} numberOfLines={1} adjustsFontSizeToFit>
                {t('পরিস্থিতি স্বাভাবিক')}
              </Txt>
            </View>
            <Txt size={14} color={colors.text5}>
              {t('২ ঘণ্টা আগে হালনাগাদ')}
            </Txt>
          </View>
          <View style={{ width: 50, height: 50, borderRadius: 25, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' }}>
            <ShieldCheck size={24} color={colors.ink} />
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 'auto' }}>
          {days.map(([d, Icon, temp]) => (
            <View key={d} style={{ flex: 1, backgroundColor: colors.darkRaised, borderRadius: 18, paddingVertical: 12, alignItems: 'center', gap: 4 }}>
              <Txt size={14} color={colors.text5}>
                {t(d)}
              </Txt>
              <Icon size={22} color={colors.lime} />
              <Txt size={18} weight={700} color={colors.white}>
                {t(temp)}
              </Txt>
            </View>
          ))}
        </View>
      </View>
      <Float index={2} style={{ position: 'absolute', left: 30, right: 6, top: 262, transform: [{ rotate: '-2.5deg' }] }}>
        <View style={[{ backgroundColor: '#FFF1D6', borderWidth: 2, borderBottomWidth: 5, borderColor: '#F3D9A4', borderRadius: 24, paddingVertical: 14, paddingHorizontal: 16, flexDirection: 'row', gap: 12, alignItems: 'center' }, cardShadow, { shadowOpacity: 0.12 }]}>
          <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: '#FFB020', alignItems: 'center', justifyContent: 'center' }}>
            <RoadIcon size={22} color={colors.ink} />
          </View>
          <View style={{ flex: 1, gap: 1 }}>
            <Txt size={17} weight={700} color="#3D2600">
              {t('খাগড়াছড়ি থেকে এসকর্ট')}
            </Txt>
            <Txt size={14.5} color="#6B4300">
              {t('সকাল ১০টা ও বিকেল ৩টায় ছাড়ে')}
            </Txt>
          </View>
        </View>
      </Float>
      <Float index={3} style={{ position: 'absolute', right: 20, top: -6 }}>
        <View style={{ position: 'absolute', top: 5, width: 56, height: 56, borderRadius: 28, backgroundColor: '#A92F33' }} />
        <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center' }}>
          <Bell size={24} color={colors.white} />
        </View>
      </Float>
    </>
  );
}

function Passport({ cw }: { cw: number }) {
  const { t } = useT();
  const stamps = [destinationImages.sreemangal, destinationImages['sajek-valley'], destinationImages['saint-martin']];
  return (
    <>
      <View style={{ position: 'absolute', left: 0, top: 20, width: cw, height: 300, backgroundColor: colors.ink, borderRadius: 32, overflow: 'hidden' }}>
        <View style={{ backgroundColor: colors.lime, paddingVertical: 18, paddingHorizontal: 22, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Txt size={18} weight={700}>
            {t('ডিজিটাল ট্রাভেল পাসপোর্ট')}
          </Txt>
          <Globe size={22} color={colors.ink} />
        </View>
        <View style={{ paddingVertical: 20, paddingHorizontal: 22, gap: 16, flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
            <Txt size={64} weight={800} color={colors.white} style={{ lineHeight: 72 }}>
              {t('২৭')}
            </Txt>
            <Txt size={20} color={colors.text5}>
              {t('/ ৬৪ জেলা')}
            </Txt>
          </View>
          <View style={{ flexDirection: 'row', gap: 5 }}>
            {Array.from({ length: 8 }, (_, k) => (
              <View key={k} style={{ flex: 1, height: 10, borderRadius: 99, backgroundColor: k < 6 ? colors.teal : '#34363B' }} />
            ))}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 'auto' }}>
            {stamps.map((src, k) => (
              <View key={k} style={{ marginLeft: k ? -12 : 0, width: 64, height: 64, borderRadius: 32, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}>
                <Image source={src} style={{ width: 58, height: 58, borderRadius: 29 }} contentFit="cover" />
              </View>
            ))}
            <Txt size={15} color="#C9CBCF" style={{ marginLeft: 14, flex: 1 }} numberOfLines={1}>
              {t('শেষ ভ্রমণ: শ্রীমঙ্গল')}
            </Txt>
          </View>
        </View>
      </View>
      <Float index={4} style={{ position: 'absolute', left: -4, top: 296, transform: [{ rotate: '-3deg' }] }}>
        <Badge icon={Award} bg="#FFB020" fg={colors.ink} label={t('পাহাড়প্রেমী')} />
      </Float>
      <Float index={5} style={{ position: 'absolute', right: 0, top: 326, transform: [{ rotate: '3deg' }] }}>
        <Badge icon={Flame} bg="#FFE1DA" fg={colors.red} label={t('টানা ৫ মাস')} />
      </Float>
    </>
  );
}

function Badge({ icon: Icon, bg, fg, label }: { icon: typeof Award; bg: string; fg: string; label: string }) {
  return (
    <View style={[{ backgroundColor: colors.white, borderWidth: 2, borderBottomWidth: 5, borderColor: colors.border, borderRadius: 24, paddingVertical: 12, paddingHorizontal: 16, flexDirection: 'row', gap: 10, alignItems: 'center' }, cardShadow, { shadowOpacity: 0.12 }]}>
      <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={22} color={fg} />
      </View>
      <Txt size={17} weight={700}>
        {label}
      </Txt>
    </View>
  );
}
