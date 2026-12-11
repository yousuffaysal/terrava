/**
 * S02 Onboarding: teal progress bar, বাং/EN switch, skip, three slides that
 * slide sideways (750ms, cubic-bezier(.65,0,.35,1)) over full-bleed photos
 * that fade into the page, and the dark slide-to-continue control. Cards sit
 * still (no bobbing). Slide 3 plays the passport being stamped, slide 4 builds
 * the shareable trip recap card and slides its boarding pass out. Slide 1's
 * suggestion is the first in-season destination from the database.
 */
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { ArrowRight, Award, Bell, CalendarDays, Check, Cloud, Globe, MapPin, Mountain, Plane, Share2, ShieldCheck, Sun } from 'lucide-react-native';
import { useCallback, useEffect, useId, useMemo, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop, Text as SvgText, TextPath } from 'react-native-svg';

import { RoadIcon } from '@/components/icons';
import { SLIDER_ONBOARDING, SlideToConfirm } from '@/components/SlideToConfirm';
import { Txt } from '@/components/Txt';
import { useLangStore, useT } from '@/i18n';
import { isInSeason, photoOf, useDestinations } from '@/services/destinations';
import { colors } from '@/theme/tokens';
import { monthName } from '@/utils/dates';

const AnimatedPath = Animated.createAnimatedComponent(Path);

const SLIDES = [
  { title: 'প্রতি মাসে নতুন গন্তব্য, আপনার পছন্দে', body: 'ঋতু, সরকারি ছুটি আর আগ্রহ মিলিয়ে সাজেশন। সাথে কম পরিচিত সুন্দর জায়গাও।' },
  { title: 'যাওয়ার আগে জেনে নিন পরিস্থিতি', body: 'আবহাওয়া, রাস্তা, দুর্যোগ ও স্বাস্থ্যঝুঁকি এক জায়গায়। জরুরি কিছু হলে সাথে সাথে নোটিফিকেশন।' },
  { title: 'প্রতিটি ভ্রমণ জমা থাকুক', body: 'ছবি, জেলার হিসাব, ব্যাজ আর উইশলিস্ট নিয়ে আপনার ডিজিটাল ট্রাভেল ডায়েরি।' },
  { title: 'ভ্রমণ শেষে গল্পটা শেয়ার করুন', body: 'প্রতিটি ট্রিপ থেকে তৈরি হয় রুট, ছবি আর ব্যাজসহ একটা কার্ড। এক চাপে পাঠান বন্ধুদের বা স্টোরিতে।' },
];

const cardShadow = { shadowColor: colors.ink, shadowOpacity: 0.14, shadowRadius: 18, shadowOffset: { width: 0, height: 18 }, elevation: 8 };

export default function Onboarding() {
  const { t, lang } = useT();
  const setLang = useLangStore((s) => s.setLang);
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [i, setI] = useState(0);
  const [shift] = useState(() => new Animated.Value(0));
  const [pct] = useState(() => new Animated.Value(1 / SLIDES.length));
  const last = i === SLIDES.length - 1;
  const cw = width - 48;
  // Full-bleed photo area: from the very top of the screen down to just above the text.
  const visual = Math.min(height * 0.6, 560);
  const stage = 360; // illustration box under the header

  useEffect(() => {
    Animated.timing(shift, { toValue: -i * width, duration: 750, easing: Easing.bezier(0.65, 0, 0.35, 1), useNativeDriver: true }).start();
    Animated.timing(pct, { toValue: (i + 1) / SLIDES.length, duration: 600, easing: Easing.bezier(0.34, 1.35, 0.64, 1), useNativeDriver: false }).start();
  }, [i, width, shift, pct]);

  const next = useCallback(() => {
    if (last) router.replace('/preferences');
    else setI((x) => x + 1);
  }, [last]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper, overflow: 'hidden' }}>
      <Animated.View style={{ flexDirection: 'row', width: width * SLIDES.length, transform: [{ translateX: shift }] }}>
        {SLIDES.map((s, k) => (
          <View key={k} style={{ width }}>
            <Backdrop source={BACKDROPS[k](k === 0 ? undefined : null)} height={visual} slide={k} />
            <View style={{ paddingTop: insets.top + 74, paddingHorizontal: 24, gap: 22 }}>
              <View style={{ height: stage }}>
                {k === 0 ? (
                  <Suggestion cw={cw} />
                ) : k === 1 ? (
                  <Situation cw={cw} />
                ) : k === 2 ? (
                  <Passport key={i === 2 ? 'on' : 'off'} cw={cw} active={i === 2} />
                ) : (
                  <TripRecap key={i === 3 ? 'on' : 'off'} cw={cw} active={i === 3} />
                )}
              </View>
              <View style={{ gap: 12 }}>
                <Txt size={33} weight={700} style={{ lineHeight: lang === 'bn' ? 44 : 39 }}>
                  {t(s.title)}
                </Txt>
                <Txt size={17.5} color={colors.text2} style={{ lineHeight: 26 }}>
                  {t(s.body)}
                </Txt>
              </View>
            </View>
          </View>
        ))}
      </Animated.View>

      {/* Header floats over the photo */}
      <View style={{ position: 'absolute', top: insets.top + 8, left: 24, right: 24, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Pressable onPress={() => setI(0)} style={{ flex: 1, height: 14, borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.7)', overflow: 'hidden' }} accessibilityLabel={t('প্রথম স্লাইড')}>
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
        <Pressable
          onPress={() => router.replace('/preferences')}
          accessibilityRole="button"
          hitSlop={12}
          style={{ height: 36, paddingHorizontal: 12, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.88)', justifyContent: 'center' }}
        >
          <Txt size={15} weight={700} color={colors.ink}>
            {t('এড়িয়ে যান')}
          </Txt>
        </Pressable>
      </View>

      <View style={{ position: 'absolute', left: 24, right: 24, bottom: Math.max(insets.bottom, 34) + 12 }}>
        <SlideToConfirm
          key={i}
          palette={SLIDER_ONBOARDING}
          icon={ArrowRight}
          label={t(last ? 'স্লাইড করে শুরু করুন' : 'স্লাইড করে এগিয়ে যান')}
          onConfirm={next}
        />
      </View>
    </View>
  );
}

const BACKDROPS: ((p?: null) => number | undefined)[] = [() => undefined, () => require('../../assets/hero/sajek.webp'), () => require('../../assets/hero/sylhet.webp'), () => require('../../assets/hero/panam.webp')];

/** Edge-to-edge photo that fades into the page colour (no box). Slide 1 uses the live suggestion photo. */
function Backdrop({ source, height, slide }: { source: number | undefined; height: number; slide: number }) {
  const { data } = useDestinations();
  const pick = useMemo(() => data?.items.find((d) => isInSeason(d) && photoOf(d)), [data]);
  const img = slide === 0 ? photoOf(pick) || require('../../assets/slots/ob-hero-1.webp') : source;
  const id = `ob${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height }} pointerEvents="none">
      <Image source={img} style={{ width: '100%', height: '100%' }} contentFit="cover" transition={300} />
      {/* soft tint at the top so the header reads, long fade into the paper at the bottom */}
      <Svg width="100%" height="100%" style={{ position: 'absolute' }} preserveAspectRatio="none" viewBox="0 0 10 100">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.paper} stopOpacity={0.35} />
            <Stop offset="0.18" stopColor={colors.paper} stopOpacity={0} />
            <Stop offset="0.55" stopColor={colors.paper} stopOpacity={0.08} />
            <Stop offset="0.85" stopColor={colors.paper} stopOpacity={0.85} />
            <Stop offset="1" stopColor={colors.paper} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="10" height="100" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

function Suggestion({ cw }: { cw: number }) {
  const { t, lang } = useT();
  const { data } = useDestinations();
  const month = new Date().getMonth();
  const pick = useMemo(() => data?.items.find((d) => isInSeason(d) && photoOf(d)) ?? data?.items.find((d) => d.slug === 'nilgiri'), [data]);
  const name = pick ? (pick.region ? `${pick.name[lang]}, ${pick.region[lang]}` : pick.name[lang]) : t('নীলগিরি, বান্দরবান');
  return (
    <>
      <View style={{ position: 'absolute', right: 0, top: 10 }}>
        <View style={{ position: 'absolute', top: 6, width: 66, height: 66, borderRadius: 22, backgroundColor: colors.deepGreen }} />
        <View style={{ width: 66, height: 66, borderRadius: 22, backgroundColor: colors.teal, alignItems: 'center', justifyContent: 'center' }}>
          <Mountain size={30} color={colors.limeBright} strokeWidth={2.2} />
        </View>
      </View>
      <View style={{ position: 'absolute', left: 0, bottom: 0, width: Math.min(cw, 320) }}>
        <View style={[{ backgroundColor: colors.white, borderWidth: 2, borderBottomWidth: 5, borderColor: colors.border, borderRadius: 24, paddingVertical: 14, paddingHorizontal: 16, flexDirection: 'row', gap: 12, alignItems: 'center' }, cardShadow]}>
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
      </View>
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
              {t('উদাহরণ: অ্যাপে এভাবে দেখাবে')}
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
      <View style={{ position: 'absolute', left: 30, right: 6, top: 262, transform: [{ rotate: '-2.5deg' }] }}>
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
      </View>
      <View style={{ position: 'absolute', right: 20, top: -6 }}>
        <View style={{ position: 'absolute', top: 5, width: 56, height: 56, borderRadius: 28, backgroundColor: '#A92F33' }} />
        <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center' }}>
          <Bell size={24} color={colors.white} />
        </View>
      </View>
    </>
  );
}

const STAMPS = [
  { place: 'শ্রীমঙ্গল', date: 'অক্টো ২০২৬', ink: colors.teal, rot: -14, x: 0.06, y: 112 },
  { place: 'সাজেক ভ্যালি', date: 'নভে ২০২৬', ink: colors.red, rot: 9, x: 0.37, y: 98 },
  { place: 'সেন্টমার্টিন', date: 'ডিসে ২০২৬', ink: '#1F5F8B', rot: -6, x: 0.66, y: 120 },
];

/**
 * The passport being made: the card rises in, then three trip stamps are
 * pressed onto it one by one (each lands with a thud and a small card jolt),
 * the district count ticks up and a badge appears. Replays whenever the slide
 * opens; shows the finished card at once with Reduce Motion on.
 */
function Passport({ cw, active }: { cw: number; active: boolean }) {
  const { t, n } = useT();
  const [card] = useState(() => new Animated.Value(0));
  const [jolt] = useState(() => new Animated.Value(0));
  const [stamps] = useState(() => STAMPS.map(() => new Animated.Value(0)));
  const [badge] = useState(() => new Animated.Value(0));
  const [share] = useState(() => new Animated.Value(0));
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    [card, jolt, badge, share, ...stamps].forEach((v) => v.setValue(0));
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (cancelled) return;
      if (reduce) {
        card.setValue(1);
        badge.setValue(1);
        share.setValue(1);
        stamps.forEach((v) => v.setValue(1));
        setCount(STAMPS.length);
        return;
      }
      const press = (k: number) =>
        Animated.sequence([
          Animated.delay(k === 0 ? 350 : 260),
          Animated.timing(stamps[k], { toValue: 1, duration: 240, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
          Animated.sequence([
            Animated.timing(jolt, { toValue: 1, duration: 60, useNativeDriver: true }),
            Animated.spring(jolt, { toValue: 0, friction: 4, tension: 160, useNativeDriver: true }),
          ]),
        ]);
      const anim = Animated.sequence([
        Animated.spring(card, { toValue: 1, friction: 8, tension: 60, useNativeDriver: true }),
        ...STAMPS.map((_, k) => press(k)),
        Animated.spring(badge, { toValue: 1, friction: 6, tension: 90, useNativeDriver: true }),
        Animated.delay(150),
        Animated.spring(share, { toValue: 1, friction: 7, tension: 70, useNativeDriver: true }),
      ]);
      // Count each district as its stamp lands.
      const ids = stamps.map((v, k) => v.addListener(({ value }) => value >= 0.99 && setCount((c) => Math.max(c, k + 1))));
      anim.start(() => stamps.forEach((v, k) => v.removeListener(ids[k])));
    });
    return () => {
      cancelled = true;
      [card, jolt, badge, share, ...stamps].forEach((v) => v.stopAnimation());
    };
  }, [active, card, jolt, badge, share, stamps]);

  const cardH = 300;
  return (
    <>
      <Animated.View
        style={{
          position: 'absolute',
          left: 0,
          top: 10,
          width: cw,
          height: cardH,
          backgroundColor: colors.ink,
          borderRadius: 32,
          overflow: 'hidden',
          borderBottomWidth: 6,
          borderBottomColor: '#000',
          opacity: card,
          transform: [
            { translateY: card.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) },
            { scale: card.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) },
            { translateY: jolt.interpolate({ inputRange: [0, 1], outputRange: [0, 4] }) },
          ],
        }}
      >
        <View style={{ backgroundColor: colors.lime, paddingVertical: 16, paddingHorizontal: 22, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Txt size={18} weight={700}>
            {t('ডিজিটাল ট্রাভেল পাসপোর্ট')}
          </Txt>
          <Globe size={22} color={colors.ink} />
        </View>
        <View style={{ paddingTop: 14, paddingHorizontal: 22, flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
          <Txt size={44} weight={800} color={colors.white} style={{ lineHeight: 50 }}>
            {n(count)}
          </Txt>
          <Txt size={18} color={colors.text5}>
            {t('/ ৬৪ জেলা')}
          </Txt>
        </View>
        {/* faint passport page lines */}
        {[0, 1, 2].map((k) => (
          <View key={k} style={{ position: 'absolute', left: 22, right: 22, top: 150 + k * 44, height: 1, backgroundColor: '#2A2C31' }} />
        ))}
        {STAMPS.map((st, k) => (
          <Animated.View
            key={st.place}
            style={{
              position: 'absolute',
              left: st.x * cw,
              top: st.y,
              opacity: stamps[k].interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 0.9, 0.92] }),
              transform: [{ rotate: `${st.rot}deg` }, { scale: stamps[k].interpolate({ inputRange: [0, 1], outputRange: [2.2, 1] }) }],
            }}
          >
            <Stamp place={t(st.place)} date={t(st.date)} ink={st.ink} />
          </Animated.View>
        ))}
      </Animated.View>
      <Animated.View
        style={{
          position: 'absolute',
          right: 0,
          top: cardH - 14,
          opacity: badge,
          transform: [{ rotate: '3deg' }, { scale: badge.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }],
        }}
      >
        <Badge icon={Award} bg="#FFB020" fg={colors.ink} label={t('পাহাড়প্রেমী')} />
      </Animated.View>
      <SharePill anim={share} style={{ position: 'absolute', right: 14, top: -8 }} />
    </>
  );
}

/** A round rubber stamp: double ring, place name, date. */
function Stamp({ place, date, ink }: { place: string; date: string; ink: string }): ReactNode {
  const size = 104;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={size / 2} cy={size / 2} r={size / 2 - 3} stroke={ink} strokeWidth={3} fill="rgba(255,255,255,0.04)" />
        <Circle cx={size / 2} cy={size / 2} r={size / 2 - 10} stroke={ink} strokeWidth={1.5} strokeDasharray="4 3" fill="none" />
      </Svg>
      <Image source={require('../../assets/brand/terrava-wordmark.png')} style={{ width: 54, height: 13 }} contentFit="contain" tintColor={ink} accessibilityLabel="TERRAVA" />
      <Txt size={13.5} weight={800} color={ink} align="center" numberOfLines={1} style={{ maxWidth: size - 24 }}>
        {place}
      </Txt>
      <Txt size={10.5} weight={700} color={ink}>
        {date}
      </Txt>
    </View>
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

/** Lime "share" pill that slides in from the right once a card is finished. */
function SharePill({ anim, style }: { anim: Animated.Value; style: ViewStyle }) {
  const { t } = useT();
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: anim,
          transform: [{ translateX: anim.interpolate({ inputRange: [0, 1], outputRange: [60, 0] }) }, { rotate: '-3deg' }],
        },
      ]}
    >
      <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 7, height: 38, paddingHorizontal: 14, borderRadius: 19, backgroundColor: colors.lime, borderWidth: 2, borderBottomWidth: 4, borderColor: colors.ink }, cardShadow]}>
        <Share2 size={16} color={colors.ink} strokeWidth={2.5} />
        <Txt size={14.5} weight={800}>
          {t('শেয়ার করুন')}
        </Txt>
      </View>
    </Animated.View>
  );
}

const ROUTE = 'M16 96 C26 84 30 80 38 70 S52 58 60 54 S80 46 90 40 S104 34 108 26 L124 18';

/** Faint topographic lines, like the recap poster's background. */
function Contours({ color }: { color: string }) {
  return (
    <Svg width="100%" height="100%" style={{ position: 'absolute' }} viewBox="0 0 100 80" preserveAspectRatio="none">
      {[0, 1, 2, 3, 4, 5].map((k) => (
        <Path
          key={k}
          d={`M-5 ${8 + k * 13} C 15 ${2 + k * 13}, 30 ${18 + k * 13}, 50 ${9 + k * 13} S 85 ${2 + k * 13}, 105 ${12 + k * 13}`}
          stroke={color}
          strokeWidth={0.35}
          fill="none"
        />
      ))}
    </Svg>
  );
}

/** Round "verified trip" seal with text running round the ring. */
function Seal({ size }: { size: number }) {
  const id = `seal${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const c = size / 2;
  const r = c - 9;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Defs>
          <Path id={id} d={`M ${c - r} ${c} a ${r} ${r} 0 1 1 ${2 * r} 0 a ${r} ${r} 0 1 1 ${-2 * r} 0`} />
        </Defs>
        <Circle cx={c} cy={c} r={c - 2} stroke={colors.paper} strokeWidth={1.5} strokeDasharray="2 3" fill="rgba(5,74,64,0.55)" />
        <SvgText fill={colors.paper} fontSize={7.4} fontWeight="700" letterSpacing={1.6}>
          <TextPath href={`#${id}`}>VERIFIED TRIP · MADE FOR THE JOURNEY ·</TextPath>
        </SvgText>
      </Svg>
      <View style={{ width: size * 0.5, height: size * 0.5, borderRadius: size, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' }}>
        <Check size={size * 0.26} color={colors.ink} strokeWidth={3.5} />
      </View>
    </View>
  );
}

/**
 * The trip recap card people get after a trip: the poster rises, the title
 * lands, the photo drops in, the route draws itself, the seal is pressed,
 * the boarding pass slides out from under it and a share button arrives.
 * Plays once per visit to the slide (no loops).
 */
function TripRecap({ cw, active }: { cw: number; active: boolean }) {
  const { t } = useT();
  const [poster] = useState(() => new Animated.Value(0));
  const [title] = useState(() => new Animated.Value(0));
  const [photo] = useState(() => new Animated.Value(0));
  const [map] = useState(() => new Animated.Value(0));
  const [draw] = useState(() => new Animated.Value(0));
  const [seal] = useState(() => new Animated.Value(0));
  const [jolt] = useState(() => new Animated.Value(0));
  const [ticket] = useState(() => new Animated.Value(0));
  const [share] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!active) return;
    const all = [poster, title, photo, map, draw, seal, jolt, ticket, share];
    let cancelled = false;
    all.forEach((v) => v.setValue(0));
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (cancelled) return;
      if (reduce) {
        all.forEach((v) => v !== jolt && v.setValue(1));
        return;
      }
      const thud = Animated.sequence([
        Animated.timing(jolt, { toValue: 1, duration: 60, useNativeDriver: true }),
        Animated.spring(jolt, { toValue: 0, friction: 4, tension: 160, useNativeDriver: true }),
      ]);
      Animated.sequence([
        Animated.spring(poster, { toValue: 1, friction: 8, tension: 60, useNativeDriver: true }),
        Animated.timing(title, { toValue: 1, duration: 260, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
        thud,
        Animated.parallel([
          Animated.spring(photo, { toValue: 1, friction: 7, tension: 70, useNativeDriver: true }),
          Animated.sequence([Animated.delay(120), Animated.spring(map, { toValue: 1, friction: 8, tension: 70, useNativeDriver: true })]),
        ]),
        Animated.timing(draw, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }),
        Animated.timing(seal, { toValue: 1, duration: 260, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
        Animated.sequence([
          Animated.timing(jolt, { toValue: 1, duration: 60, useNativeDriver: true }),
          Animated.spring(jolt, { toValue: 0, friction: 4, tension: 160, useNativeDriver: true }),
        ]),
        Animated.timing(ticket, { toValue: 1, duration: 650, easing: Easing.bezier(0.65, 0, 0.35, 1), useNativeDriver: true }),
        Animated.spring(share, { toValue: 1, friction: 7, tension: 70, useNativeDriver: true }),
      ]).start();
    });
    return () => {
      cancelled = true;
      all.forEach((v) => v.stopAnimation());
    };
  }, [active, poster, title, photo, map, draw, seal, jolt, ticket, share]);

  const posterH = 262;
  const polW = 116;
  const mapW = cw - 32 - polW - 12;
  const sealSize = 84;
  return (
    <>
      {/* Boarding pass: sits under the poster and slides out of it */}
      <Animated.View
        style={{
          position: 'absolute',
          left: 10,
          right: 10,
          top: posterH - 12,
          height: 104,
          borderRadius: 18,
          overflow: 'hidden',
          flexDirection: 'row',
          backgroundColor: colors.paper,
          borderWidth: 2,
          borderColor: colors.ink,
          opacity: ticket.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 1] }),
          transform: [{ translateY: ticket.interpolate({ inputRange: [0, 1], outputRange: [-96, 0] }) }],
          ...cardShadow,
        }}
      >
        <View style={{ flex: 1 }}>
          <View style={{ height: 26, backgroundColor: colors.ink, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 6 }}>
            <Plane size={12} color={colors.lime} />
            <Txt size={9.5} font="label" weight={800} color={colors.lime} style={{ letterSpacing: 2, flex: 1 }} numberOfLines={1}>
              BOARDING PASS
            </Txt>
            <Image source={require('../../assets/brand/terrava-wordmark.png')} style={{ width: 58, height: 14 }} contentFit="contain" tintColor={colors.paper} accessibilityLabel="TERRAVA" />
          </View>
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 8 }}>
            <View>
              <Txt size={30} font="display" color={colors.ink}>
                DAC
              </Txt>
              <Txt size={11} color={colors.text2}>
                {t('ঢাকা')}
              </Txt>
            </View>
            <View style={{ flex: 1, alignItems: 'center', gap: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.ink, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 }}>
                <Plane size={10} color={colors.lime} />
                <Txt size={10.5} weight={800} color={colors.lime}>
                  {t('৪২০ কিমি')}
                </Txt>
              </View>
              <View style={{ alignSelf: 'stretch', height: 0, borderTopWidth: 1.5, borderColor: colors.text3, borderStyle: 'dashed' }} />
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Txt size={30} font="display" color={colors.ink}>
                SJK
              </Txt>
              <Txt size={11} color={colors.text2}>
                {t('সাজেক ভ্যালি')}
              </Txt>
            </View>
          </View>
        </View>
        <View style={{ width: 76, backgroundColor: colors.lime, borderLeftWidth: 1.5, borderLeftColor: colors.ink, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
          <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.ink, borderWidth: 3, borderColor: colors.teal, alignItems: 'center', justifyContent: 'center' }}>
            <Mountain size={20} color={colors.lime} strokeWidth={2.4} />
          </View>
          <Txt size={10} weight={800} align="center" numberOfLines={1}>
            {t('পাহাড়প্রেমী')}
          </Txt>
        </View>
      </Animated.View>

      {/* Poster */}
      <Animated.View
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: cw,
          height: posterH,
          borderRadius: 28,
          backgroundColor: colors.teal,
          borderBottomWidth: 6,
          borderBottomColor: colors.deepGreen,
          opacity: poster,
          transform: [
            { translateY: poster.interpolate({ inputRange: [0, 1], outputRange: [36, 0] }) },
            { scale: poster.interpolate({ inputRange: [0, 1], outputRange: [0.93, 1] }) },
            { translateY: jolt.interpolate({ inputRange: [0, 1], outputRange: [0, 4] }) },
          ],
          ...cardShadow,
        }}
      >
        <View style={{ ...StyleFill, borderRadius: 28, overflow: 'hidden' }}>
          <Contours color="rgba(205,232,74,0.22)" />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 14 }}>
          <Image source={require('../../assets/brand/terrava-wordmark.png')} style={{ width: 84, height: 21 }} contentFit="contain" tintColor={colors.paper} accessibilityLabel="TERRAVA" />
          <View style={{ borderWidth: 1, borderColor: 'rgba(205,232,74,0.5)', borderRadius: 12, paddingHorizontal: 9, paddingVertical: 3 }}>
            <Txt size={9} font="label" weight={800} color={colors.lime} style={{ letterSpacing: 1.6 }}>
              TRIP RECAP · 2026
            </Txt>
          </View>
        </View>
        <Animated.View
          style={{
            paddingHorizontal: 16,
            marginTop: 4,
            opacity: title.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }),
            transform: [{ scale: title.interpolate({ inputRange: [0, 1], outputRange: [1.7, 1] }) }],
            transformOrigin: 'left center',
          }}
        >
          <View>
            <Txt size={48} font="display" color={colors.deepGreen} style={{ position: 'absolute', left: 3, top: 3, lineHeight: 54 }}>
              SAJEK
            </Txt>
            <Txt size={48} font="display" color={colors.lime} style={{ lineHeight: 54 }}>
              SAJEK
            </Txt>
          </View>
          <Txt size={20} font="display" color={colors.paper} style={{ lineHeight: 24, marginTop: -4 }}>
            ADVENTURE
          </Txt>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
            <MapPin size={12} color={colors.lime} />
            <Txt size={12} weight={600} color={colors.paper}>
              {t('সাজেক ভ্যালি, রাঙামাটি')}
            </Txt>
          </View>
        </Animated.View>

        {/* Seal, pressed onto the poster */}
        <Animated.View
          style={{
            position: 'absolute',
            right: 12,
            top: 42,
            opacity: seal.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }),
            transform: [{ scale: seal.interpolate({ inputRange: [0, 1], outputRange: [2.1, 1] }) }, { rotate: seal.interpolate({ inputRange: [0, 1], outputRange: ['-40deg', '-8deg'] }) }],
          }}
        >
          <Seal size={sealSize} />
        </Animated.View>

        {/* Polaroid */}
        <Animated.View
          style={{
            position: 'absolute',
            left: 14,
            bottom: 16,
            width: polW,
            padding: 6,
            paddingBottom: 18,
            backgroundColor: colors.white,
            borderRadius: 6,
            opacity: photo,
            transform: [
              { translateY: photo.interpolate({ inputRange: [0, 1], outputRange: [-40, 0] }) },
              { rotate: photo.interpolate({ inputRange: [0, 1], outputRange: ['-14deg', '-4deg'] }) },
            ],
            ...cardShadow,
          }}
        >
          <View style={{ position: 'absolute', top: -7, left: 34, width: 46, height: 14, backgroundColor: 'rgba(205,232,74,0.85)', zIndex: 2 }} />
          <Image source={require('../../assets/hero/sajek.webp')} style={{ width: polW - 12, height: 70, borderRadius: 2 }} contentFit="cover" />
          <Txt size={8.5} weight={700} color={colors.teal} style={{ position: 'absolute', left: 7, bottom: 3 }} numberOfLines={1}>
            {t('দিন ২ · মেঘের উপরে সকাল')}
          </Txt>
        </Animated.View>

        {/* Route map */}
        <Animated.View
          style={{
            position: 'absolute',
            right: 14,
            bottom: 16,
            width: mapW,
            height: 100,
            borderRadius: 14,
            backgroundColor: '#F1F0E6',
            overflow: 'hidden',
            opacity: map,
            transform: [{ translateX: map.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) }, { rotate: '2.5deg' }],
          }}
        >
          <Txt size={8} font="label" weight={800} color={colors.teal} style={{ position: 'absolute', left: 9, top: 6, letterSpacing: 1.4 }}>
            TRIP ROUTE
          </Txt>
          <Svg width="100%" height="100%" viewBox="0 0 140 112" preserveAspectRatio="xMidYMid meet">
            <Path d="M0 30 C30 40 50 10 80 30 S120 60 140 40" stroke="#D9D8CC" strokeWidth={0.8} fill="none" />
            <Path d="M0 80 C25 70 45 95 75 80 S115 70 140 88" stroke="#D9D8CC" strokeWidth={0.8} fill="none" />
            <AnimatedPath
              d={ROUTE}
              stroke={colors.ink}
              strokeWidth={6}
              fill="none"
              strokeLinecap="round"
              strokeDasharray="170"
              strokeDashoffset={draw.interpolate({ inputRange: [0, 1], outputRange: [170, 0] })}
            />
            <AnimatedPath
              d={ROUTE}
              stroke={colors.lime}
              strokeWidth={3}
              fill="none"
              strokeLinecap="round"
              strokeDasharray="170"
              strokeDashoffset={draw.interpolate({ inputRange: [0, 1], outputRange: [170, 0] })}
            />
            <Circle cx={16} cy={96} r={5} fill={colors.white} stroke={colors.ink} strokeWidth={2.5} />
            <Circle cx={124} cy={18} r={6} fill={colors.lime} stroke={colors.ink} strokeWidth={2.5} />
          </Svg>
          <View style={{ position: 'absolute', right: 26, top: 6, backgroundColor: colors.ink, borderRadius: 7, paddingHorizontal: 6, paddingVertical: 1 }}>
            <Txt size={9} weight={800} color={colors.lime}>
              {t('সাজেক')}
            </Txt>
          </View>
          <View style={{ position: 'absolute', left: 22, bottom: 4, backgroundColor: colors.white, borderRadius: 6, paddingHorizontal: 5 }}>
            <Txt size={8.5} weight={700}>
              {t('খাগড়াছড়ি')}
            </Txt>
          </View>
        </Animated.View>
      </Animated.View>

      <SharePill anim={share} style={{ position: 'absolute', right: 10, top: posterH - 34 }} />
    </>
  );
}

const StyleFill = { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 } as const;
