/** Home feed (S04) cards for sections 04 and 07–11. */
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { BadgeCheck, CalendarDays, Heart, MapPin, Mountain } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { destinationImages } from '@/data/images';
import { useT } from '@/i18n';
import { useSession } from '@/services/auth';
import { useMyTrips, useTrip } from '@/services/trips';
import { dateRange, daysUntil } from '@/utils/dates';
import type { Destination } from '@/services/destinations';
import { colors, radius, space } from '@/theme/tokens';

import { SaveButton } from './SaveButton';
import { Txt } from './Txt';
import { Avatar } from './ui';

const open = (slug: string) => router.push({ pathname: '/destination/[slug]', params: { slug } });

export function Carousel({ children, snap }: { children: ReactNode; snap?: number }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      snapToInterval={snap}
      decelerationRate={snap ? 'fast' : 'normal'}
      contentContainerStyle={{ paddingHorizontal: space.screenX, gap: 14 }}
    >
      {children}
    </ScrollView>
  );
}

function Photo({ slug, style }: { slug: string; style: object }) {
  const src = destinationImages[slug];
  return (
    <View style={[{ overflow: 'hidden', backgroundColor: colors.limeTint }, style]}>
      {src ? (
        <Image source={src} style={{ flex: 1 }} contentFit="cover" transition={200} />
      ) : (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Mountain size={36} color={colors.limeDark} />
        </View>
      )}
    </View>
  );
}

/** 04 For you: tall card with a one-line reason. */
export function ForYouCard({ d, meta }: { d: Destination; meta: string }) {
  const { lang } = useT();
  return (
    <Pressable onPress={() => open(d.slug)} accessibilityRole="button" style={{ width: 260 }}>
      <View style={{ height: 300, borderRadius: radius.xl, overflow: 'hidden' }}>
        <Photo slug={d.slug} style={{ flex: 1 }} />
        <View style={{ position: 'absolute', top: 12, right: 12 }}>
          <SaveButton destinationId={d.id} />
        </View>
        <View
          style={{
            position: 'absolute',
            left: 12,
            right: 12,
            bottom: 12,
            backgroundColor: colors.white,
            borderRadius: radius.md,
            padding: 14,
            gap: 2,
          }}
        >
          <Txt size={19} weight={700} numberOfLines={1}>
            {d.name[lang]}
          </Txt>
          <Txt size={13} color={colors.text3} numberOfLines={1}>
            {meta}
          </Txt>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.lime }} />
            <Txt size={13} weight={600} color={colors.teal} numberOfLines={1}>
              {d.short[lang]}
            </Txt>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

/** 07 Best this month / 08 Hidden gems: compact photo card. */
export function MiniCard({ d }: { d: Destination }) {
  const { lang } = useT();
  return (
    <Pressable onPress={() => open(d.slug)} accessibilityRole="button" style={{ width: 190, gap: 8 }}>
      <Photo slug={d.slug} style={{ height: 150, borderRadius: radius.lg }} />
      <View style={{ paddingHorizontal: 2 }}>
        <Txt size={17} weight={700} numberOfLines={1}>
          {d.name[lang]}
        </Txt>
        <Txt size={13} color={colors.text3} numberOfLines={2}>
          {d.hiddenGem && d.region ? d.region[lang] : d.short[lang]}
        </Txt>
      </View>
    </Pressable>
  );
}

/** 09 Nearby: name, area, distance badge. */
export function NearbyRow({ d, km }: { d: Destination; km: number }) {
  const { lang, n } = useT();
  return (
    <Pressable
      onPress={() => open(d.slug)}
      accessibilityRole="button"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        padding: 14,
        borderRadius: radius.lg,
        backgroundColor: colors.white,
        borderWidth: 2,
        borderColor: colors.border,
      }}
    >
      <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.limeTint, alignItems: 'center', justifyContent: 'center' }}>
        <MapPin size={20} color={colors.ink} />
      </View>
      <View style={{ flex: 1 }}>
        <Txt size={16} weight={700} numberOfLines={1}>
          {d.name[lang]}
        </Txt>
        <Txt size={13} color={colors.text3} numberOfLines={1}>
          {d.region?.[lang] ?? ''}
        </Txt>
      </View>
      <View style={{ alignItems: 'center', backgroundColor: colors.paper, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 6 }}>
        <Txt font="label" size={18} weight={800}>
          {n(km)}
        </Txt>
        <Txt size={11} weight={600} color={colors.text3}>
          {lang === 'bn' ? 'কিমি' : 'km'}
        </Txt>
      </View>
    </Pressable>
  );
}

/** 10 Upcoming holiday. Demo data: holidays will come from a per-country calendar table (ADR-002). */
export function HolidayCard() {
  const { t, n } = useT();
  const days = [
    { d: 'বুধ', n: 16, holiday: true },
    { d: 'বৃহঃ', n: 17, leave: true },
    { d: 'শুক্র', n: 18 },
    { d: 'শনি', n: 19 },
  ];
  return (
    <View style={{ backgroundColor: colors.teal, borderRadius: radius.xl, padding: 20, gap: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <CalendarDays size={18} color={colors.lime} />
        <Txt font="label" size={12} weight={700} upper color={colors.lime}>
          {t('ক্যালেন্ডার')}
        </Txt>
      </View>
      <View>
        <Txt size={20} weight={800} color={colors.white}>
          {t('১৬ ডিসেম্বর · বিজয় দিবস')}
        </Txt>
        <Txt size={14} color="rgba(255,255,255,0.8)">
          {t('বৃহস্পতিবার ছুটি নিলে টানা ৪ দিন')}
        </Txt>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {days.map((x) => (
          <View
            key={x.n}
            style={{
              flex: 1,
              alignItems: 'center',
              paddingVertical: 10,
              borderRadius: 16,
              backgroundColor: x.holiday ? colors.lime : x.leave ? 'rgba(205,232,74,0.25)' : colors.deepGreen,
            }}
          >
            <Txt size={12} weight={600} color={x.holiday ? colors.ink : colors.white}>
              {t(x.d)}
            </Txt>
            <Txt font="label" size={20} weight={800} color={x.holiday ? colors.ink : colors.white}>
              {n(x.n)}
            </Txt>
          </View>
        ))}
      </View>
      <Pressable
        onPress={() => router.navigate('/explore')}
        accessibilityRole="button"
        style={{ height: 50, borderRadius: radius.pill, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' }}
      >
        <Txt size={15} weight={700}>
          {t('৪ দিনের ১২টি ট্রিপ আইডিয়া')}
        </Txt>
      </Pressable>
    </View>
  );
}

/** 11 Community post (demo). Verification status is always shown (Handoff §6). */
export function CommunityCard() {
  const { t, n } = useT();
  return (
    <View style={{ backgroundColor: colors.white, borderRadius: radius.xl, borderWidth: 2, borderColor: colors.border, padding: 16, gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Avatar id="av-t" diameter={40} />
        <View style={{ flex: 1 }}>
          <Txt size={15} weight={700}>
            {t('তানিয়া রহমান')}
          </Txt>
          <Txt size={12} color={colors.text3}>
            {t('সাজেক ভ্যালি · ৩৫ মিনিট আগে')}
          </Txt>
        </View>
      </View>
      <Image source={require('../../assets/slots/com-post-1.webp')} style={{ height: 180, borderRadius: radius.md }} contentFit="cover" />
      <Txt size={15} color={colors.text2}>
        {t('রুইলুই পাড়া পর্যন্ত রাস্তা শুকনো। সকাল ১০টার এসকর্ট সময়মতো ছেড়েছে, পথে কোনো সমস্যা হয়নি।')}
      </Txt>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.okTint, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4, flexShrink: 1 }}>
          <BadgeCheck size={14} color={colors.okText} />
          <Txt size={12} weight={600} color={colors.okText} numberOfLines={1} style={{ flexShrink: 1 }}>
            {t('AI ও ৩ জন ভ্রমণকারী নিশ্চিত করেছেন')}
          </Txt>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Heart size={16} color={colors.red} fill={colors.red} />
          <Txt font="label" size={13} weight={700}>
            {n(42)}
          </Txt>
        </View>
      </View>
    </View>
  );
}

/** 12 Your next trip: the soonest upcoming trip, or a prompt to plan one. */
export function NextTripCard() {
  const { t, n, lang } = useT();
  const session = useSession();
  const trips = useMyTrips();
  const next = (trips.data ?? []).find((tr) => tr.start_date && daysUntil(tr.end_date ?? tr.start_date) >= 0);
  const detail = useTrip(next?.id);

  if (!session || !next) {
    return (
      <Pressable
        onPress={() => router.push('/plan/new')}
        accessibilityRole="button"
        style={{ backgroundColor: colors.white, borderRadius: radius.xl, borderWidth: 2, borderBottomWidth: 6, borderColor: colors.border, padding: 18, gap: 8 }}
      >
        <Txt size={18} weight={800}>
          {t('এখনো কোনো ট্রিপ নেই')}
        </Txt>
        <Txt size={14} color={colors.text2}>
          {t('গন্তব্য বেছে নিন, তারিখ দিন, দিনভিত্তিক প্ল্যান তৈরি হবে।')}
        </Txt>
        <Txt size={15} weight={800} color={colors.teal}>
          {t('নতুন ট্রিপ')} →
        </Txt>
      </Pressable>
    );
  }

  const left = Math.max(0, daysUntil(next.start_date!));
  const packing = detail.data?.packing ?? [];
  const packed = packing.filter((p) => p.packed).length;

  return (
    <View style={{ backgroundColor: colors.white, borderRadius: radius.xl, borderWidth: 2, borderBottomWidth: 6, borderColor: colors.border, padding: 18, gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ flex: 1 }}>
          <Txt size={20} weight={700} numberOfLines={1}>
            {next.title}
          </Txt>
          <Txt size={13} color={colors.text3}>
            {`${dateRange(next.start_date, next.end_date, lang)} · ${lang === 'bn' ? `${n(next.party_size)} জন` : `${next.party_size} ${next.party_size === 1 ? 'person' : 'people'}`}`}
          </Txt>
        </View>
        <View style={{ backgroundColor: colors.lime, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 8, alignItems: 'center' }}>
          <Txt font="label" size={24} weight={800}>
            {n(left)}
          </Txt>
          <Txt size={12} weight={600}>
            {t('দিন বাকি')}
          </Txt>
        </View>
      </View>
      {packing.length ? (
        <View style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Txt size={13} weight={600} color={colors.text2}>
              {t('প্যাকিং চেকলিস্ট')}
            </Txt>
            <Txt font="label" size={13} weight={700}>
              {`${n(packed)} / ${n(packing.length)}`}
            </Txt>
          </View>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.paper, overflow: 'hidden' }}>
            <View style={{ width: `${(packed / packing.length) * 100}%`, height: '100%', backgroundColor: colors.teal }} />
          </View>
        </View>
      ) : null}
      <Pressable
        onPress={() => router.push({ pathname: '/trip/[id]', params: { id: next.id } })}
        accessibilityRole="button"
        style={{ height: 52, borderRadius: radius.pill, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}
      >
        <Txt size={16} weight={700} color={colors.lime}>
          {t('প্ল্যান খুলুন')}
        </Txt>
      </Pressable>
    </View>
  );
}
