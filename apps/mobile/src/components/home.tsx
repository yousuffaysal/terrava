/**
 * Home (S04) building blocks, measured from `TERRAVA App v3.dc.html`:
 * hero crossfade, category tiles, For-you cards, quick actions, group card,
 * safety alerts, month / hidden-gem / nearby cards, holiday, community, next trip.
 */
import { Image, type ImageSource } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useId, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, ScrollView, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { timeAgo, toBanglaDigits, useT } from '@/i18n';
import { useSession } from '@/services/auth';
import { photoOf, type Destination } from '@/services/destinations';
import { holidayHeadline, weekday, type CommunityPost, type HolidayPlan, type SafetyAlert } from '@/services/feed';
import { useProfile } from '@/services/profile';
import { useMyTrips, useTrip } from '@/services/trips';
import { colors, space, live, themed } from '@/theme/tokens';
import { BN_MONTHS, EN_MONTHS, dateRange, daysUntil } from '@/utils/dates';

import { ArrowRightIcon, CheckCircleIcon, ChevronRightIcon, ClockIcon, DropIcon, FogIcon, HillsIcon, PlusIcon, ThumbIcon } from './icons';
import { SaveButton } from './SaveButton';
import { Txt } from './Txt';
import { Avatar, AvatarStack, Raised, type AvatarRef } from './ui';

type Icon = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

const open = (slug: string) => router.push({ pathname: '/destination/[slug]', params: { slug } });

// ── Shared ────────────────────────────────────────────────────

/** Vertical ink fade under card captions (design: transparent → rgba(20,21,24,.86) at 70%). */
export function Shade({ height, to = 0.86, at = 0.7 }: { height: number; to?: number; at?: number }) {
  const id = `sh${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <Svg pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }} width="100%" height={height}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={colors.ink} stopOpacity={0} />
          <Stop offset={at} stopColor={colors.ink} stopOpacity={to} />
          <Stop offset="1" stopColor={colors.ink} stopOpacity={to} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

export function Carousel({ children, gap = 14, snap }: { children: ReactNode; gap?: number; snap?: number }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      snapToInterval={snap}
      decelerationRate={snap ? 'fast' : 'normal'}
      contentContainerStyle={{ paddingHorizontal: space.screenX, gap, paddingBottom: 4 }}
    >
      {children}
    </ScrollView>
  );
}

export function Photo({ source, radius = 0, style }: { source?: ImageSource; radius?: number; style?: object }) {
  return (
    <View style={[{ overflow: 'hidden', borderRadius: radius, backgroundColor: themed('#DAD8D0', '#24423A') }, style]}>
      {source ? (
        <Image source={source} style={{ flex: 1 }} contentFit="cover" transition={250} />
      ) : (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.limeTint }}>
          <HillsIcon size={36} color={colors.limeDark} />
        </View>
      )}
    </View>
  );
}

/** Press feedback for whole cards: a gentle spring sink. */
export function PressCard({ onPress, label, style, children }: { onPress?: () => void; label?: string; style?: object; children: ReactNode }) {
  const [s] = useState(() => new Animated.Value(1));
  const to = (v: number) => Animated.spring(s, { toValue: v, useNativeDriver: true, speed: 40, bounciness: v === 1 ? 8 : 0 }).start();
  return (
    <Pressable onPress={onPress} onPressIn={() => to(0.97)} onPressOut={() => to(1)} accessibilityRole="button" accessibilityLabel={label}>
      <Animated.View style={[style, { transform: [{ scale: s }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

/** "১৬ ডিসেম্বর" / "16 December". */
export function longDate(iso: string, lang: 'bn' | 'en') {
  const d = new Date(`${iso}T00:00:00`);
  return lang === 'bn' ? `${toBanglaDigits(String(d.getDate()))} ${BN_MONTHS[d.getMonth()]}` : `${d.getDate()} ${EN_MONTHS[d.getMonth()]}`;
}

// ── 01 Hero: six photos crossfading every 4s behind greeting + search ──

const HEROES: { src: ImageSource; alt: string }[] = [
  { src: require('../../assets/hero/sajek.webp'), alt: 'সাজেক ভ্যালি' },
  { src: require('../../assets/hero/saint-martin.webp'), alt: 'সেন্ট মার্টিন' },
  { src: require('../../assets/hero/panam.webp'), alt: 'পানাম নগর' },
  { src: require('../../assets/hero/sundarbans.webp'), alt: 'সুন্দরবন' },
  { src: require('../../assets/hero/sylhet.webp'), alt: 'সিলেটের চা বাগান' },
  { src: require('../../assets/hero/waterfall.webp'), alt: 'নাফাখুম, বান্দরবান' },
];
const HERO_EASE = Easing.bezier(0.4, 0, 0.2, 1);

export function HomeHero({ height = 390 }: { height?: number }) {
  const [top, setTop] = useState(0);
  const cur = useRef(0);
  const [layers] = useState(() => HEROES.map((_, i) => ({ o: new Animated.Value(i === 0 ? 1 : 0), s: new Animated.Value(1) })));

  useFocusEffect(
    useCallback(() => {
      let timer: ReturnType<typeof setInterval> | undefined;
      let alive = true;
      AccessibilityInfo.isReduceMotionEnabled()
        .catch(() => false)
        .then((reduce) => {
          if (reduce || !alive) return;
          timer = setInterval(() => {
            const a = layers[cur.current];
            const nx = (cur.current + 1) % HEROES.length;
            const b = layers[nx];
            cur.current = nx;
            setTop(nx);
            b.o.setValue(0);
            b.s.setValue(1.08);
            const go = (v: Animated.Value, toValue: number) =>
              Animated.timing(v, { toValue, duration: 900, easing: HERO_EASE, useNativeDriver: true });
            Animated.parallel([go(a.o, 0), go(a.s, 1.04), go(b.o, 1), go(b.s, 1)]).start();
          }, 4000);
        });
      return () => {
        alive = false;
        if (timer) clearInterval(timer);
      };
    }, [layers]),
  );

  return (
    <View pointerEvents="none" style={{ height, overflow: 'hidden' }} accessible accessibilityRole="image" accessibilityLabel={HEROES[top].alt}>
      {HEROES.map((h, i) => (
        <Animated.View
          key={h.alt}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: i === top ? 2 : 1,
            opacity: layers[i].o,
            transform: [{ scale: layers[i].s }],
          }}
        >
          <Image source={h.src} style={{ flex: 1 }} contentFit="cover" />
        </Animated.View>
      ))}
      {/* The design masks the photo with a soft, slanted blob: fade into the page at top and bottom. */}
      <Svg style={{ position: 'absolute', top: 0, left: 0, zIndex: 3 }} width="100%" height={height}>
        <Defs>
          <LinearGradient id="heroTop" x1="0.47" y1="0.13" x2="0.53" y2="0.36">
            <Stop offset="0" stopColor={colors.cream} stopOpacity={1} />
            <Stop offset="1" stopColor={colors.cream} stopOpacity={0} />
          </LinearGradient>
          <LinearGradient id="heroBottom" x1="0.49" y1="0.72" x2="0.51" y2="0.9">
            <Stop offset="0" stopColor={colors.cream} stopOpacity={0} />
            <Stop offset="1" stopColor={colors.cream} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#heroTop)" />
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#heroBottom)" />
      </Svg>
    </View>
  );
}

// ── 03 Category tile ──────────────────────────────────────────

export function CategoryTile({ icon: I, label, tint, onPress }: { icon: Icon; label: string; tint: string; onPress?: () => void }) {
  return (
    <PressCard onPress={onPress} label={label} style={{ width: 78, alignItems: 'center', gap: 8 }}>
      <View
        style={{
          width: 72,
          height: 72,
          borderRadius: 24,
          backgroundColor: tint,
          borderBottomWidth: 5,
          borderBottomColor: 'rgba(20,21,24,0.08)',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <I size={30} color={colors.text} strokeWidth={2} />
      </View>
      <Txt size={15} weight={600} align="center" numberOfLines={1}>
        {label}
      </Txt>
    </PressCard>
  );
}

// ── 04 For you ────────────────────────────────────────────────

export function ForYouCard({ d, meta }: { d: Destination; meta: string }) {
  const { lang } = useT();
  return (
    <PressCard
      onPress={() => open(d.slug)}
      label={d.name[lang]}
      style={{ width: 292, height: 372, borderRadius: 30, overflow: 'hidden', backgroundColor: themed('#DAD8D0', '#24423A') }}
    >
      <Photo source={photoOf(d)} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
      <Shade height={190} />
      <View style={{ position: 'absolute', right: 14, top: 14 }}>
        <SaveButton destinationId={d.id} />
      </View>
      <View pointerEvents="none" style={{ position: 'absolute', left: 20, right: 20, bottom: 20, gap: 4 }}>
        <Txt size={28} weight={700} color={colors.white} numberOfLines={1}>
          {d.name[lang]}
        </Txt>
        <Txt size={15.5} color="#E2E3E5" numberOfLines={1}>
          {meta}
        </Txt>
        <Txt size={15} weight={600} color={colors.lime} numberOfLines={1} style={{ marginTop: 8 }}>
          {d.short[lang]}
        </Txt>
      </View>
    </PressCard>
  );
}

// ── 05 Quick actions ──────────────────────────────────────────

const QUICK = live(() => ({
  ink: { face: colors.ink, base: '#000000', circle: colors.lime, icon: colors.ink, title: colors.white, sub: colors.text5 },
  white: { face: colors.surface, base: themed('#E0DDD4', '#24423A'), circle: colors.infoTint, icon: colors.text, title: colors.text, sub: colors.text2 },
  red: { face: colors.red, base: '#A92F33', circle: colors.white, icon: colors.red, title: colors.white, sub: '#FFE1DA' },
} as const));

export function QuickTile({
  icon: I,
  title,
  sub,
  tone,
  circle,
  onPress,
}: {
  icon: Icon;
  title: string;
  sub: string;
  tone: keyof typeof QUICK;
  /** Icon circle colour for white tiles. */
  circle?: string;
  onPress?: () => void;
}) {
  const c = QUICK[tone];
  return (
    <Raised
      face={c.face}
      base={c.base}
      depth={5}
      radius={24}
      onPress={onPress}
      label={title}
      style={{ flex: 1 }}
      faceStyle={{ height: 118, padding: 16, justifyContent: 'space-between' }}
    >
      <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: circle ?? c.circle, alignItems: 'center', justifyContent: 'center' }}>
        <I size={22} color={c.icon} strokeWidth={2.2} />
      </View>
      <View>
        <Txt size={18} weight={700} color={c.title} numberOfLines={1}>
          {title}
        </Txt>
        <Txt size={14} color={c.sub} numberOfLines={1}>
          {sub}
        </Txt>
      </View>
    </Raised>
  );
}

export function GroupTripCard({ onPress }: { onPress: () => void }) {
  const { t } = useT();
  return (
    <PressCard
      onPress={onPress}
      label={t('গ্রুপ ট্রিপ তৈরি করুন')}
      style={{
        backgroundColor: colors.surface,
        borderWidth: 2,
        borderColor: colors.outline,
        borderBottomWidth: 6,
        borderRadius: 28,
        padding: 16,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
      }}
    >
      <AvatarStack ids={['av-2', 'av-3', 'av-4']} diameter={40} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt size={18} weight={700} numberOfLines={1}>
          {t('গ্রুপ ট্রিপ তৈরি করুন')}
        </Txt>
        <Txt size={14.5} color={colors.text2} numberOfLines={2}>
          {t('একসাথে প্ল্যান, লাইভ ম্যাপ, গ্রুপ SOS')}
        </Txt>
      </View>
      <View style={{ paddingBottom: 4 }}>
        <View style={{ position: 'absolute', top: 4, left: 0, width: 46, height: 46, borderRadius: 23, backgroundColor: colors.deepGreen }} />
        <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: colors.teal, alignItems: 'center', justifyContent: 'center' }}>
          <PlusIcon size={22} color={colors.limeBright} strokeWidth={2.4} />
        </View>
      </View>
    </PressCard>
  );
}

// ── 06 Safety updates ─────────────────────────────────────────

const TOPIC_ICON: Record<string, Icon> = { weather: FogIcon, health: DropIcon };

/** The lead alert: amber card with icon, body and source line. */
export function SafetyAlertCard({ a, onPress }: { a: SafetyAlert; onPress?: () => void }) {
  const { lang } = useT();
  const I = TOPIC_ICON[a.topic] ?? FogIcon;
  return (
    <PressCard
      onPress={onPress}
      label={a.title[lang]}
      style={{ backgroundColor: themed('#FFF1D6', '#33280F'), borderWidth: 2, borderColor: themed('#F3D9A4', '#5A4520'), borderBottomWidth: 5, borderRadius: 24, padding: 18, gap: 12 }}
    >
      <View style={{ flexDirection: 'row', gap: 14, alignItems: 'flex-start' }}>
        <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: '#FFB020', alignItems: 'center', justifyContent: 'center' }}>
          <I size={24} color={colors.ink} strokeWidth={2.2} />
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Txt size={19} weight={700} color={themed('#3D2600', '#F2C063')}>
            {a.title[lang]}
          </Txt>
          {a.body ? (
            <Txt size={15.5} color={themed('#5A3A00', '#F2C063')}>
              {a.body[lang]}
            </Txt>
          ) : null}
        </View>
      </View>
      {/* Handoff §6: every safety item shows its source and age. */}
      <Txt size={14} color={themed('#7A5200', '#F2C063')} style={{ paddingLeft: 62 }}>
        {`${a.source} · ${timeAgo(a.startsAt, lang)}`}
      </Txt>
    </PressCard>
  );
}

export function SafetyAlertRow({ a, onPress }: { a: SafetyAlert; onPress?: () => void }) {
  const { lang } = useT();
  const I = TOPIC_ICON[a.topic] ?? DropIcon;
  const red = a.severity === 'alert';
  return (
    <PressCard
      onPress={onPress}
      label={a.title[lang]}
      style={{
        backgroundColor: colors.surface,
        borderWidth: 2,
        borderColor: colors.border,
        borderBottomWidth: 5,
        borderRadius: 24,
        paddingVertical: 14,
        paddingHorizontal: 16,
        flexDirection: 'row',
        gap: 14,
        alignItems: 'center',
      }}
    >
      <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: red ? themed('#FFE1DA', '#3A1C20') : colors.infoTint, alignItems: 'center', justifyContent: 'center' }}>
        <I size={22} color={red ? colors.red : colors.text} strokeWidth={2.2} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt size={17} weight={700} numberOfLines={2}>
          {a.title[lang]}
        </Txt>
        <Txt size={14.5} color={colors.text2} numberOfLines={1}>
          {a.body?.[lang] ?? `${a.source} · ${timeAgo(a.startsAt, lang)}`}
        </Txt>
      </View>
      <ChevronRightIcon size={20} color={colors.text} strokeWidth={2.3} />
    </PressCard>
  );
}

// ── 07 Best this month / 08 Hidden gems / 09 Nearby ──────────

export function MonthCard({ d }: { d: Destination }) {
  const { lang } = useT();
  return (
    <PressCard onPress={() => open(d.slug)} label={d.name[lang]} style={{ width: 208, gap: 10 }}>
      <Photo source={photoOf(d)} radius={26} style={{ width: 208, height: 240 }} />
      <View style={{ gap: 2, paddingHorizontal: 4 }}>
        <Txt size={19} weight={700} numberOfLines={1}>
          {d.name[lang]}
        </Txt>
        <Txt size={15} color={colors.text2} numberOfLines={2}>
          {d.short[lang]}
        </Txt>
      </View>
    </PressCard>
  );
}

export function GemFeature({ d }: { d: Destination }) {
  const { lang } = useT();
  return (
    <PressCard
      onPress={() => open(d.slug)}
      label={d.name[lang]}
      style={{ height: 220, borderRadius: 30, overflow: 'hidden', backgroundColor: themed('#DAD8D0', '#24423A') }}
    >
      <Photo source={photoOf(d)} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
      <Shade height={130} to={0.85} at={1} />
      <View pointerEvents="none" style={{ position: 'absolute', left: 20, right: 20, bottom: 18 }}>
        <Txt size={25} weight={700} color={colors.white} numberOfLines={1}>
          {d.name[lang]}
        </Txt>
        <Txt size={15.5} color="#E2E3E5" numberOfLines={1}>
          {[d.region?.[lang], d.short[lang]].filter(Boolean).join(' · ')}
        </Txt>
      </View>
    </PressCard>
  );
}

export function GemSmall({ d }: { d: Destination }) {
  const { lang } = useT();
  return (
    <View style={{ flex: 1 }}>
      <PressCard onPress={() => open(d.slug)} label={d.name[lang]} style={{ gap: 8 }}>
        <Photo source={photoOf(d)} radius={24} style={{ height: 150 }} />
        <View style={{ paddingHorizontal: 4 }}>
          <Txt size={18} weight={700} numberOfLines={1}>
            {d.name[lang]}
          </Txt>
          <Txt size={14.5} color={colors.text2} numberOfLines={1}>
            {d.region?.[lang] ?? d.short[lang]}
          </Txt>
        </View>
      </PressCard>
    </View>
  );
}

export function NearbyRow({ d, km }: { d: Destination; km: number }) {
  const { lang, n } = useT();
  return (
    <PressCard
      onPress={() => open(d.slug)}
      label={d.name[lang]}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        padding: 12,
        backgroundColor: colors.surface,
        borderWidth: 2,
        borderColor: colors.border,
        borderBottomWidth: 5,
        borderRadius: 24,
      }}
    >
      <Photo source={photoOf(d)} radius={18} style={{ width: 72, height: 72 }} />
      <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
        <Txt size={18} weight={700} numberOfLines={1}>
          {d.name[lang]}
        </Txt>
        <Txt size={15} color={colors.text2} numberOfLines={1}>
          {d.region?.[lang] ?? ''}
        </Txt>
      </View>
      <View style={{ alignItems: 'flex-end', paddingRight: 6 }}>
        <Txt size={20} weight={700}>
          {n(Math.round(km))}
        </Txt>
        <Txt size={13} color={colors.text2}>
          {lang === 'bn' ? 'কিমি' : 'km'}
        </Txt>
      </View>
    </PressCard>
  );
}

// ── 10 Upcoming holiday ───────────────────────────────────────

export function HolidayCard({ plan, ideas, onIdeas }: { plan: HolidayPlan; ideas: number; onIdeas: () => void }) {
  const { lang, n } = useT();
  const len = plan.days.length;
  const tentative = plan.holiday.tentative ? (lang === 'bn' ? ' (সম্ভাব্য)' : ' (tentative)') : '';
  return (
    <View style={{ paddingBottom: 6 }}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 6, bottom: 0, borderRadius: 30, backgroundColor: '#000000' }} />
      <View style={{ backgroundColor: colors.ink, borderRadius: 30, padding: 22, gap: 18 }}>
        <View style={{ gap: 4 }}>
          <Txt size={15} weight={600} color={colors.lime} numberOfLines={1}>
            {`${longDate(plan.holiday.day, lang)} · ${plan.holiday.name[lang]}${tentative}`}
          </Txt>
          <Txt size={24} weight={700} color={colors.white}>
            {holidayHeadline(plan, lang)}
          </Txt>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {plan.days.slice(0, 5).map((d) => {
            const leave = d.off === 'leave';
            const fg = leave ? colors.white : colors.limeBright;
            return (
              <View
                key={d.iso}
                style={{
                  flex: 1,
                  height: 78,
                  borderRadius: 20,
                  backgroundColor: leave ? 'transparent' : colors.teal,
                  borderWidth: leave ? 2 : 0,
                  borderStyle: leave ? 'dashed' : 'solid',
                  borderColor: '#6B6E74',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Txt size={14} weight={600} color={fg}>
                  {weekday(d.iso, lang)}
                </Txt>
                <Txt size={26} weight={800} color={fg} style={{ lineHeight: 30 }}>
                  {n(new Date(`${d.iso}T00:00:00`).getDate())}
                </Txt>
              </View>
            );
          })}
        </View>
        <Pressable
          onPress={onIdeas}
          accessibilityRole="button"
          style={({ pressed }) => ({
            height: 54,
            borderRadius: 18,
            backgroundColor: pressed ? '#323438' : colors.darkRaised,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 18,
          })}
        >
          <Txt size={17} weight={600} color={colors.white} numberOfLines={1} style={{ flexShrink: 1 }}>
            {lang === 'bn' ? `${n(len)} দিনের ${n(ideas)}টি ট্রিপ আইডিয়া` : `${ideas} trip ideas for ${len} days`}
          </Txt>
          <ArrowRightIcon size={20} color={colors.white} strokeWidth={2.3} />
        </Pressable>
      </View>
    </View>
  );
}

// ── 11 Community ──────────────────────────────────────────────

export function CommunityCard({
  post,
  photoHeight = 190,
  liked,
  confirmed,
  onLike,
  onConfirm,
}: {
  post: CommunityPost;
  photoHeight?: number;
  liked?: boolean;
  confirmed?: boolean;
  onLike?: () => void;
  /** "I saw this too": only offered on other people's reports that are not verified yet. */
  onConfirm?: () => void;
}) {
  const { t, n, lang } = useT();
  const verified = post.status === 'verified';
  const tone = verified ? '#1E7A45' : '#7A4B00';
  const StatusIcon = verified ? CheckCircleIcon : ClockIcon;
  const where = post.destination ? `${post.destination.name[lang]} · ` : '';
  return (
    <View style={{ backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, borderBottomWidth: 5, borderRadius: 24, padding: 16, gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Avatar id={post.author.avatar} diameter={44} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt size={17} weight={700} numberOfLines={1}>
            {post.author.name}
          </Txt>
          <Txt size={14.5} color={colors.text2} numberOfLines={1}>
            {where + timeAgo(post.createdAt, lang)}
          </Txt>
        </View>
      </View>
      <Txt size={17}>{post.body}</Txt>
      {post.photoUrl ? <Photo source={{ uri: post.photoUrl }} radius={20} style={{ height: photoHeight }} /> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
          <StatusIcon size={20} color={tone} strokeWidth={2.2} />
          <Txt size={15} weight={600} color={tone} numberOfLines={1} style={{ flexShrink: 1 }}>
            {verified
              ? lang === 'bn'
                ? `${n(post.confirmCount)} জন নিশ্চিত করেছেন`
                : `Confirmed by ${post.confirmCount}`
              : t('যাচাই চলছে')}
          </Txt>
        </View>
        <Pressable
          onPress={onLike}
          disabled={!onLike}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('ভালো লেগেছে')}
          accessibilityState={{ selected: !!liked }}
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, transform: [{ scale: pressed ? 0.9 : 1 }] })}
        >
          <ThumbIcon size={18} color={liked ? colors.teal : colors.text2} strokeWidth={liked ? 2.6 : 2.1} />
          <Txt size={15} weight={liked ? 700 : 400} color={liked ? colors.teal : colors.text2}>
            {n(post.likeCount)}
          </Txt>
        </Pressable>
      </View>
      {onConfirm && !verified && !post.isMine ? (
        <Pressable
          onPress={onConfirm}
          accessibilityRole="button"
          accessibilityState={{ selected: !!confirmed }}
          style={({ pressed }) => ({
            height: 44,
            borderRadius: 14,
            backgroundColor: confirmed ? colors.limeTint : colors.paper,
            borderWidth: 2,
            borderColor: confirmed ? colors.limeDark : colors.border,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            transform: [{ scale: pressed ? 0.97 : 1 }],
          })}
        >
          <CheckCircleIcon size={18} color={confirmed ? colors.teal : colors.text} strokeWidth={2.2} />
          <Txt size={15.5} weight={600} color={confirmed ? colors.teal : colors.text}>
            {t(confirmed ? 'আপনি নিশ্চিত করেছেন' : 'আমিও দেখেছি, ঠিক আছে')}
          </Txt>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Shown when nobody has reported yet: invites the first report. */
export function CommunityEmpty({ onPress }: { onPress: () => void }) {
  const { t } = useT();
  return (
    <PressCard
      onPress={onPress}
      label={t('এখানকার পরিস্থিতি জানান')}
      style={{ backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, borderBottomWidth: 5, borderRadius: 24, padding: 16, gap: 6 }}
    >
      <Txt size={17} weight={700}>
        {t('এখানকার পরিস্থিতি জানান')}
      </Txt>
      <Txt size={15} color={colors.text2}>
        {t('ছবি বা ভিডিওসহ রিপোর্ট করুন')}
      </Txt>
    </PressCard>
  );
}

// ── 12 Your next trip ─────────────────────────────────────────

const FRAME = () => ({
  borderRadius: 30,
  overflow: 'hidden' as const,
  borderWidth: 2,
  borderColor: colors.outline,
  borderBottomWidth: 6,
  backgroundColor: colors.surface,
});

export function NextTripCard() {
  const { t, n, lang } = useT();
  const session = useSession();
  const trips = useMyTrips();
  const next = (trips.data ?? []).find((tr) => tr.start_date && daysUntil(tr.end_date ?? tr.start_date) >= 0);
  const detail = useTrip(next?.id);
  const me = useProfile().data;

  if (!session || !next) {
    return (
      <PressCard onPress={() => router.push(session ? '/plan/new' : '/sign-in')} label={t('নতুন ট্রিপ')} style={FRAME()}>
        <View style={{ backgroundColor: colors.lime, padding: 20, gap: 2 }}>
          <Txt color={colors.ink} size={26} weight={700}>
            {t('এখনো কোনো ট্রিপ নেই')}
          </Txt>
          <Txt color={colors.ink} size={16}>{t('গন্তব্য বেছে নিন, তারিখ দিন, দিনভিত্তিক প্ল্যান তৈরি হবে।')}</Txt>
        </View>
        <View style={{ paddingVertical: 18, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 6 }}>
          <Txt size={16} weight={600}>
            {t(session ? 'নতুন ট্রিপ' : 'সাইন ইন করুন')}
          </Txt>
          <ArrowRightIcon size={20} color={colors.text} strokeWidth={2.3} />
        </View>
      </PressCard>
    );
  }

  const left = Math.max(0, daysUntil(next.start_date!));
  const packing = detail.data?.packing ?? [];
  const packed = packing.filter((p) => p.packed).length;
  // Only the traveller's own face; the rest of the party is a count (no stock faces for real people).
  const shown: AvatarRef[] = [me?.avatar ?? 'av-1'];
  const extra = next.party_size - shown.length;

  return (
    <PressCard onPress={() => router.push({ pathname: '/trip/[id]', params: { id: next.id } })} label={next.title} style={FRAME()}>
      <View style={{ backgroundColor: colors.lime, padding: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12 }}>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Txt color={colors.ink} size={28} weight={700} numberOfLines={1}>
            {next.title}
          </Txt>
          <Txt color={colors.ink} size={16} numberOfLines={1}>
            {`${dateRange(next.start_date, next.end_date, lang)} · ${lang === 'bn' ? `${n(next.party_size)} জন` : `${next.party_size} ${next.party_size === 1 ? 'person' : 'people'}`}`}
          </Txt>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Txt color={colors.ink} size={44} weight={800} style={{ lineHeight: 46 }}>
            {n(left)}
          </Txt>
          <Txt color={colors.ink} size={15} weight={600}>
            {t('দিন বাকি')}
          </Txt>
        </View>
      </View>
      <View style={{ paddingVertical: 18, paddingHorizontal: 20, gap: 14 }}>
        {packing.length ? (
          <View style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Txt size={16} weight={600}>
                {t('প্যাকিং চেকলিস্ট')}
              </Txt>
              <Txt size={16} weight={600}>
                {`${n(packed)} / ${n(packing.length)}`}
              </Txt>
            </View>
            <View style={{ height: 14, borderRadius: 99, backgroundColor: themed('#ECEAE3', '#1C352E'), overflow: 'hidden' }}>
              <View
                style={{
                  width: `${(packed / packing.length) * 100}%`,
                  height: '100%',
                  borderRadius: 99,
                  backgroundColor: colors.teal,
                  borderBottomWidth: 4,
                  borderBottomColor: 'rgba(0,0,0,0.1)',
                }}
              />
            </View>
          </View>
        ) : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <AvatarStack ids={shown} diameter={38} />
            {extra > 0 ? (
              <View
                style={{
                  marginLeft: -10,
                  width: 38,
                  height: 38,
                  borderRadius: 19,
                  backgroundColor: colors.ink,
                  borderWidth: 3,
                  borderColor: colors.white,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Txt size={13} weight={700} color={colors.white}>
                  {`+${n(extra)}`}
                </Txt>
              </View>
            ) : null}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Txt size={16} weight={600}>
              {t('প্ল্যান খুলুন')}
            </Txt>
            <ArrowRightIcon size={20} color={colors.text} strokeWidth={2.3} />
          </View>
        </View>
      </View>
    </PressCard>
  );
}
