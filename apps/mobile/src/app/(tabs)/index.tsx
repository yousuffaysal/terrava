/**
 * S04 Home. First pass covers sections 01–06 and 12 of the 12-section feed.
 * TODO: 07 Best this month · 08 Hidden gems · 09 Nearby · 10 Upcoming holiday
 *       · 11 Community post · scroll-reveal animation · sticky-header shadow.
 */
import { Image } from 'expo-image';
import { router } from 'expo-router';
import {
  Bell,
  Bot,
  ChevronDown,
  Coffee,
  Heart,
  Landmark,
  Leaf,
  MapPin,
  Mic,
  Mountain,
  Navigation,
  Search,
  ShieldCheck,
  Siren,
  TreePalm,
  Users,
  Waves,
  type LucideIcon,
} from 'lucide-react-native';
import { Pressable, ScrollView, TextInput, View } from 'react-native';

import { Pad, TabScreen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { Avatar, Card, IconButton, SectionHeader, StatusPill } from '@/components/ui';
import { categories, demoUser, forYou, nextTrip, safetyUpdates } from '@/data/demo';
import { useLangStore, useT } from '@/i18n';
import { uiFont } from '@/theme/fonts';
import { colors, radius, space } from '@/theme/tokens';

const categoryIcons: Record<(typeof categories)[number]['icon'], LucideIcon> = {
  Mountain,
  Waves,
  Leaf,
  Landmark,
  Coffee,
  TreePalm,
};

export default function Home() {
  const { t, n, lang } = useT();
  const toggleLang = useLangStore((s) => s.toggle);

  return (
    <TabScreen bg={colors.cream}>
      {/* 01 Header */}
      <Pad gap={20}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Avatar id={demoUser.avatar} diameter={56} ring={colors.lime} />
          <View style={{ flex: 1 }}>
            <Txt size={13} color={colors.text3}>
              {t('আপনার অবস্থান')}
            </Txt>
            <Pressable style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }} accessibilityRole="button">
              <MapPin size={16} color={colors.ink} />
              <Txt size={17} weight={700} numberOfLines={1}>
                {t(demoUser.location)}
              </Txt>
              <ChevronDown size={16} color={colors.ink} />
            </Pressable>
          </View>
          <Pressable
            onPress={toggleLang}
            accessibilityRole="button"
            accessibilityLabel="Language / ভাষা"
            style={{
              height: 44,
              paddingHorizontal: 12,
              borderRadius: radius.pill,
              backgroundColor: colors.white,
              justifyContent: 'center',
            }}
          >
            <Txt font="label" size={12} weight={700}>
              {lang === 'bn' ? 'EN' : 'বাং'}
            </Txt>
          </Pressable>
          <IconButton icon={Bell} badge label={t('নোটিফিকেশন')} />
        </View>

        <View>
          <Txt size={32} weight={800}>
            {t(`শুভ সকাল, ${demoUser.name}`)}
          </Txt>
          <Txt size={16} color={colors.text2}>
            {t('এই সপ্তাহান্তে কোথায় যাবেন?')}
          </Txt>
        </View>

        {/* 02 Smart search */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: colors.white,
            borderRadius: radius.xl,
            borderWidth: 2,
            borderColor: colors.border,
            borderBottomWidth: 5,
            paddingLeft: 18,
            paddingRight: 6,
            height: 64,
            gap: 10,
          }}
        >
          <Search size={20} color={colors.ink} />
          <TextInput
            placeholder="What next?"
            placeholderTextColor={colors.text4}
            style={{ flex: 1, fontSize: 17, fontFamily: uiFont(lang, 500), color: colors.ink }}
            returnKeyType="search"
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('ভয়েস সার্চ')}
            style={{
              width: 50,
              height: 50,
              borderRadius: 18,
              backgroundColor: colors.teal,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Mic size={20} color={colors.lime} />
          </Pressable>
        </View>
      </Pad>

      {/* 03 Categories */}
      <View style={{ gap: 14 }}>
        <Pad>
          <SectionHeader title={t('ক্যাটাগরি')} onSeeAll={() => router.navigate('/explore')} />
        </Pad>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.screenX, gap: 14 }}>
          {categories.map((c) => {
            const Icon = categoryIcons[c.icon];
            return (
              <Pressable key={c.key} accessibilityRole="button" style={{ width: 76, alignItems: 'center', gap: 8 }}>
                <View
                  style={{
                    width: 72,
                    height: 72,
                    borderRadius: 22,
                    backgroundColor: c.tint,
                    borderBottomWidth: 4,
                    borderBottomColor: 'rgba(20,21,24,0.08)',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Icon size={28} color={colors.ink} strokeWidth={2} />
                </View>
                <Txt size={14} weight={600} align="center" numberOfLines={2}>
                  {t(c.label)}
                </Txt>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* 04 For you */}
      <View style={{ gap: 14 }}>
        <Pad>
          <SectionHeader title={t('আপনার জন্য')} subtitle={t('আপনার পছন্দ মিলিয়ে বাছাই')} onSeeAll={() => {}} />
        </Pad>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={276}
          decelerationRate="fast"
          contentContainerStyle={{ paddingHorizontal: space.screenX, gap: 16 }}
        >
          {forYou.map((d) => (
            <Pressable key={d.id} accessibilityRole="button" style={{ width: 260 }}>
              <View style={{ height: 300, borderRadius: radius.xl, overflow: 'hidden', backgroundColor: colors.border }}>
                <Image source={d.image} style={{ flex: 1 }} contentFit="cover" transition={200} />
                <View style={{ position: 'absolute', top: 12, right: 12 }}>
                  <IconButton icon={Heart} label={t('সেভ করুন')} diameter={44} />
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
                  <Txt size={19} weight={700}>
                    {t(d.name)}
                  </Txt>
                  <Txt size={13} color={colors.text3}>
                    {t(d.meta)}
                  </Txt>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.lime }} />
                    <Txt size={13} weight={600} color={colors.teal}>
                      {t(d.reason)}
                    </Txt>
                  </View>
                </View>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      {/* 05 Quick actions + Create group trip */}
      <Pad gap={12}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          <QuickAction icon={Bot} title={t('AI প্ল্যানার')} sub={t('এক মিনিটে পুরো ট্রিপ')} bg={colors.lime} />
          <QuickAction icon={Navigation} title={t('কাছাকাছি')} sub={t('আশপাশের জায়গা')} bg={colors.white} />
          <QuickAction
            icon={ShieldCheck}
            title={t('নিরাপত্তা')}
            sub={t('গন্তব্যের অবস্থা')}
            bg={colors.teal}
            fg={colors.white}
            onPress={() => router.navigate('/safety')}
          />
          <QuickAction
            icon={Siren}
            title="SOS"
            sub={t('জরুরি সহায়তা')}
            bg={colors.red}
            fg={colors.white}
            onPress={() => router.push('/sos')}
          />
        </View>
        <Pressable accessibilityRole="button">
          <Card tone="dark" style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <View
              style={{
                width: 48,
                height: 48,
                borderRadius: 16,
                backgroundColor: colors.lime,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Users size={24} color={colors.ink} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt size={17} weight={700} color={colors.white}>
                {t('গ্রুপ ট্রিপ তৈরি করুন')}
              </Txt>
              <Txt size={13} color={colors.text5}>
                {t('একসাথে প্ল্যান, লাইভ ম্যাপ, গ্রুপ SOS')}
              </Txt>
            </View>
          </Card>
        </Pressable>
      </Pad>

      {/* 06 Safety updates */}
      <Pad gap={14}>
        <SectionHeader
          title={t('নিরাপত্তা আপডেট')}
          subtitle={t('আপনার রুট ও পছন্দের জায়গার জন্য')}
          onSeeAll={() => router.navigate('/safety')}
        />
        {safetyUpdates.map((u) => (
          <Card key={u.title} style={{ gap: 8 }}>
            <Txt size={16} weight={700}>
              {t(u.title)}
            </Txt>
            <Txt size={14} color={colors.text2}>
              {t(u.body)}
            </Txt>
            {/* Handoff §6: safety items always show source and time */}
            <StatusPill status={u.status} label={t(u.source)} />
          </Card>
        ))}
      </Pad>

      {/* 12 Your next trip */}
      <Pad gap={14}>
        <SectionHeader title={t('আপনার পরবর্তী ট্রিপ')} />
        <Card style={{ gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <View style={{ flex: 1 }}>
              <Txt size={20} weight={700}>
                {t(nextTrip.name)}
              </Txt>
              <Txt size={13} color={colors.text3}>
                {t(nextTrip.meta)}
              </Txt>
            </View>
            <View
              style={{
                backgroundColor: colors.lime,
                borderRadius: 18,
                paddingHorizontal: 14,
                paddingVertical: 8,
                alignItems: 'center',
              }}
            >
              <Txt font="label" size={24} weight={800}>
                {n(nextTrip.daysLeft)}
              </Txt>
              <Txt size={12} weight={600}>
                {t('দিন বাকি')}
              </Txt>
            </View>
          </View>
          <View style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Txt size={13} weight={600} color={colors.text2}>
                {t('প্যাকিং চেকলিস্ট')}
              </Txt>
              <Txt font="label" size={13} weight={700}>
                {`${n(nextTrip.packed)} / ${n(nextTrip.packTotal)}`}
              </Txt>
            </View>
            <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.paper, overflow: 'hidden' }}>
              <View
                style={{
                  width: `${(nextTrip.packed / nextTrip.packTotal) * 100}%`,
                  height: '100%',
                  backgroundColor: colors.teal,
                }}
              />
            </View>
          </View>
          <Pressable
            accessibilityRole="button"
            style={{
              height: 52,
              borderRadius: radius.pill,
              backgroundColor: colors.ink,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Txt size={16} weight={700} color={colors.lime}>
              {t('প্ল্যান খুলুন')}
            </Txt>
          </Pressable>
        </Card>
      </Pad>
    </TabScreen>
  );
}

function QuickAction({
  icon: Icon,
  title,
  sub,
  bg,
  fg = colors.ink,
  onPress,
}: {
  icon: LucideIcon;
  title: string;
  sub: string;
  bg: string;
  fg?: string;
  onPress?: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => ({
        flexBasis: '47%',
        flexGrow: 1,
        minHeight: 112,
        borderRadius: radius.lg,
        backgroundColor: bg,
        borderWidth: bg === colors.white ? 2 : 0,
        borderColor: colors.border,
        padding: 16,
        justifyContent: 'space-between',
        transform: [{ scale: pressed ? 0.97 : 1 }],
      })}
    >
      <Icon size={26} color={fg} strokeWidth={2} />
      <View>
        <Txt size={16} weight={700} color={fg}>
          {title}
        </Txt>
        <Txt size={12} color={fg} style={{ opacity: 0.8 }}>
          {sub}
        </Txt>
      </View>
    </Pressable>
  );
}
