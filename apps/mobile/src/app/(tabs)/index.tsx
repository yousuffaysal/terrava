/**
 * S04 Home, section for section from `TERRAVA App v3.dc.html`:
 * sticky header · greeting + smart search over the crossfading hero · categories ·
 * For you · quick actions + group trip · safety updates · best this month ·
 * hidden gems · nearby · upcoming holiday · community · your next trip.
 * Destinations, alerts, holidays, community and trips all come from Supabase.
 */
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, TextInput, View } from 'react-native';

import {
  Carousel,
  CategoryTile,
  CommunityCard,
  CommunityEmpty,
  ForYouCard,
  GemFeature,
  GemSmall,
  GroupTripCard,
  HolidayCard,
  HomeHero,
  MonthCard,
  NearbyRow,
  NextTripCard,
  QuickTile,
  SafetyAlertCard,
  Photo,
  SafetyAlertRow,
} from '@/components/home';
import {
  BellIcon,
  ChevronDownIcon,
  HillsIcon,
  HistoryIcon,
  IslandIcon,
  MicIcon,
  NavProfileIcon,
  NatureIcon,
  NearIcon,
  PinIcon,
  RouteIcon,
  SearchIcon,
  SeaIcon,
  ShieldCheckIcon,
  SirenIcon,
  TeaIcon,
} from '@/components/icons';
import { Reveal } from '@/components/Reveal';
import { Pad, TabScreen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { Avatar, SectionHeader } from '@/components/ui';
import { formatKm, useT } from '@/i18n';
import { distanceKm, isInSeason, photoOf, useDestinations, type Destination } from '@/services/destinations';
import { useCommunityFeed, useNextHoliday, useSafetyAlerts } from '@/services/feed';
import { useSession } from '@/services/auth';
import { refreshLocation, useMyLocation } from '@/services/location';
import { searchDestinations } from '@/services/search';
import { firstName, useProfile } from '@/services/profile';
import { usePrefs } from '@/store/prefs';
import { uiFont } from '@/theme/fonts';
import { colors, themed, live } from '@/theme/tokens';


const CATEGORIES = live(() => [
  { key: 'hills', label: 'পাহাড়', tint: themed('#EAF5C3', '#25331A'), icon: HillsIcon },
  { key: 'sea', label: 'সমুদ্র', tint: themed('#DCEEFA', '#10283A'), icon: SeaIcon },
  { key: 'nature', label: 'প্রকৃতি', tint: themed('#DDF2E3', '#11301F'), icon: NatureIcon },
  { key: 'history', label: 'ইতিহাস', tint: themed('#F6E7CF', '#33280F'), icon: HistoryIcon },
  { key: 'tea', label: 'চা-বাগান', tint: themed('#EAF5C3', '#25331A'), icon: TeaIcon },
  { key: 'islands', label: 'দ্বীপ', tint: themed('#DCEEFA', '#10283A'), icon: IslandIcon },
] as const);

/** Bangla locative month names: "ডিসেম্বরে সেরা". */
const BN_MONTH_IN = ['জানুয়ারিতে', 'ফেব্রুয়ারিতে', 'মার্চে', 'এপ্রিলে', 'মে মাসে', 'জুনে', 'জুলাইয়ে', 'আগস্টে', 'সেপ্টেম্বরে', 'অক্টোবরে', 'নভেম্বরে', 'ডিসেম্বরে'];
const EN_MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function greeting(h: number) {
  if (h >= 5 && h < 12) return 'শুভ সকাল';
  if (h >= 12 && h < 16) return 'শুভ দুপুর';
  if (h >= 16 && h < 18) return 'শুভ বিকেল';
  if (h >= 18 && h < 21) return 'শুভ সন্ধ্যা';
  return 'শুভ রাত্রি';
}

function seasonLine(m: number) {
  if (m >= 10 || m <= 1) return 'শীতের মৌসুম, আকাশ পরিষ্কার';
  if (m >= 5 && m <= 8) return 'বর্ষায় সবুজ, ঝর্ণা ভরা';
  return 'এখন যাওয়ার সেরা সময়';
}

const photoFirst = (a: Destination, b: Destination) => Number(!photoOf(a)) - Number(!photoOf(b));
// `at` makes a repeated tap (same search or category) apply again.
const explore = (params?: Record<string, string>) => router.navigate({ pathname: '/explore', params: { ...params, at: String(Date.now()) } });

export default function Home() {
  const { t, lang, n } = useT();
  const { data } = useDestinations();
  const all = data?.items ?? [];
  const profile = useProfile().data;
  const loc = useMyLocation();
  const alertsQ = useSafetyAlerts();
  const alerts = alertsQ.data ?? [];
  const holiday = useNextHoliday().data;
  const community = useCommunityFeed(1).data ?? [];
  const interests = usePrefs((st) => st.interests) as string[];
  const [query, setQuery] = useState('');

  const now = new Date();
  const month = now.getMonth();
  const session = useSession();
  const name = profile && !profile.nameFromEmail ? firstName(profile.displayName) : '';
  const hello = name ? `${t(greeting(now.getHours()))}, ${name}` : t(greeting(now.getHours()));
  const locOff = loc.status === 'denied' || loc.status === 'unavailable';
  const place =
    loc.status === 'granted'
      ? (loc.place ?? t('আপনার অবস্থান'))
      : loc.status === 'asking' || loc.status === 'idle'
        ? t('অবস্থান খোঁজা হচ্ছে…')
        : t('লোকেশন বন্ধ · চালু করুন');

  // Rules-based picks until a recommender exists (TRD §4.4).
  const km = (d: Destination) => distanceKm(loc.coords, d);
  const matched = all.filter((d) => d.categories.some((c) => interests.includes(c)) && !d.hiddenGem);
  const forYou = (matched.length >= 2 ? matched : all.filter((d) => !d.hiddenGem)).slice().sort(photoFirst).slice(0, 5);
  const bestThisMonth = all
    .filter((d) => isInSeason(d) && !d.hiddenGem && !forYou.includes(d))
    .sort(photoFirst)
    .slice(0, 5);
  const gems = all.filter((d) => d.hiddenGem).sort(photoFirst);
  const byDistance = all.map((d) => ({ d, km: km(d) })).sort((a, b) => a.km - b.km);
  const within = byDistance.filter((x) => x.km <= 60);
  const nearby = (within.length ? within : byDistance).slice(0, 3);
  const lead = alerts.find((a) => a.severity === 'warn') ?? alerts[0];
  const rest = alerts.filter((a) => a !== lead).slice(0, 2);

  const header = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Pressable onPress={() => router.navigate('/profile')} accessibilityRole="button" accessibilityLabel={t('প্রোফাইল')}>
        {session && profile ? (
          <Avatar id={profile.avatar} diameter={46} ring={colors.lime} />
        ) : (
          <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}>
            <NavProfileIcon size={22} color={colors.text3} strokeWidth={2.1} />
          </View>
        )}
      </Pressable>
      <Pressable
        onPress={() => (loc.status === 'denied' ? void Linking.openSettings() : void refreshLocation(true))}
        accessibilityRole="button"
        style={{ flex: 1, minWidth: 0 }}
      >
        <Txt size={14} color={colors.text2}>
          {t('আপনার অবস্থান')}
        </Txt>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <PinIcon size={18} color={locOff ? colors.red : colors.text} strokeWidth={2.3} />
          <Txt size={18} weight={700} numberOfLines={1} color={locOff ? colors.red : colors.text} style={{ flexShrink: 1 }}>
            {place}
          </Txt>
          <ChevronDownIcon size={18} color={colors.text} strokeWidth={2.3} />
        </View>
      </Pressable>
      <Pressable
        onPress={() => router.navigate('/safety')}
        accessibilityRole="button"
        accessibilityLabel={t('নোটিফিকেশন')}
        style={({ pressed }) => ({
          width: 48,
          height: 48,
          borderRadius: 24,
          backgroundColor: colors.surface,
          borderWidth: 2,
          borderColor: colors.border,
          alignItems: 'center',
          justifyContent: 'center',
          transform: [{ scale: pressed ? 0.94 : 1 }],
        })}
      >
        <BellIcon size={22} color={colors.text} strokeWidth={2.1} />
        {alerts.length ? (
          <View
            style={{
              position: 'absolute',
              right: 0,
              top: 0,
              width: 14,
              height: 14,
              borderRadius: 7,
              backgroundColor: colors.red,
              borderWidth: 2.5,
              borderColor: colors.paper,
            }}
          />
        ) : null}
      </Pressable>
    </View>
  );

  return (
    <TabScreen bg={colors.cream} header={header} headerBg={themed('rgba(236,231,218,0.97)', 'rgba(13,30,26,0.97)')} gap={34}>
      {/* 01–02 Greeting + smart search over the hero */}
      <Pad gap={16} zIndex={5}>
        <View style={{ zIndex: 2, gap: 2 }}>
          <Txt size={34} weight={700}>
            {hello}
          </Txt>
          <Txt size={17} color={colors.text2}>
            {t('এই সপ্তাহান্তে কোথায় যাবেন?')}
          </Txt>
        </View>
        <View
          style={{
            zIndex: 2,
            height: 62,
            backgroundColor: colors.surface,
            borderWidth: 2,
            borderColor: colors.border,
            borderBottomWidth: 5,
            borderRadius: 22,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            paddingLeft: 18,
            paddingRight: 8,
          }}
        >
          <SearchIcon size={22} color={colors.text} strokeWidth={2.3} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="What next?"
            placeholderTextColor={colors.text3}
            returnKeyType="search"
            onSubmitEditing={() => {
              explore(query.trim() ? { q: query.trim() } : undefined);
              setQuery('');
            }}
            style={{ flex: 1, fontSize: 17, fontFamily: uiFont(lang, 500), color: colors.text, paddingVertical: 0 }}
            accessibilityLabel={t('খুঁজুন')}
          />
          <Pressable
            onPress={() => router.push('/assistant')}
            accessibilityRole="button"
            accessibilityLabel={t('ভয়েস সার্চ')}
            style={({ pressed }) => ({
              width: 44,
              height: 44,
              borderRadius: 14,
              backgroundColor: colors.teal,
              alignItems: 'center',
              justifyContent: 'center',
              transform: [{ scale: pressed ? 0.92 : 1 }],
            })}
          >
            <MicIcon size={20} color={colors.limeBright} strokeWidth={2.3} />
          </Pressable>
          {query.trim() ? <Suggestions items={all} query={query} onDone={() => setQuery('')} /> : null}
        </View>
        {/* design: margin -150px -20px -66px, height 390 */}
        <View style={{ zIndex: 0, marginTop: -150, marginBottom: -66, marginHorizontal: -20 }}>
          <HomeHero height={390} />
        </View>
      </Pad>

      {/* 03 Categories */}
      <Reveal style={{ gap: 14, zIndex: 1 }}>
        <Pad>
          <SectionHeader title={t('ক্যাটাগরি')} onSeeAll={() => explore()} />
        </Pad>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 10 }}>
          {CATEGORIES.map((c) => (
            <CategoryTile key={c.key} icon={c.icon} label={t(c.label)} tint={c.tint} onPress={() => explore({ category: c.key })} />
          ))}
        </ScrollView>
      </Reveal>

      {/* 04 For you */}
      <View style={{ gap: 14 }}>
        <Reveal>
          <Pad>
            <SectionHeader title={t('আপনার জন্য')} subtitle={t('আপনার পছন্দ মিলিয়ে বাছাই')} onSeeAll={() => explore()} />
          </Pad>
        </Reveal>
        <Carousel snap={306}>
          {forYou.map((d, i) => (
            <Reveal key={d.slug} delay={Math.min(i, 2) * 120}>
              <ForYouCard d={d} meta={[d.region?.[lang], formatKm(km(d), lang)].filter(Boolean).join(' · ')} />
            </Reveal>
          ))}
        </Carousel>
      </View>

      {/* 05 Quick actions + create group trip */}
      <Pad gap={12}>
        <Reveal style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <QuickTile icon={RouteIcon} tone="ink" title={t('AI প্ল্যানার')} sub={t('এক মিনিটে পুরো ট্রিপ')} onPress={() => router.push('/plan/new')} />
            <QuickTile icon={NearIcon} tone="white" circle={colors.infoTint} title={t('কাছাকাছি')} sub={t('আশপাশের জায়গা')} onPress={() => explore({ sort: 'near' })} />
          </View>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <QuickTile icon={ShieldCheckIcon} tone="white" circle={colors.okTint} title={t('নিরাপত্তা')} sub={t('গন্তব্যের অবস্থা')} onPress={() => router.navigate('/safety')} />
            <QuickTile icon={SirenIcon} tone="red" title="SOS" sub={t('জরুরি সহায়তা')} onPress={() => router.push('/sos')} />
          </View>
        </Reveal>
        <Reveal>
          <GroupTripCard onPress={() => router.push('/group/new' as Href)} />
        </Reveal>
      </Pad>

      {/* 06 Safety updates */}
      <Pad>
        <Reveal style={{ gap: 14 }}>
          <SectionHeader title={t('নিরাপত্তা আপডেট')} subtitle={t('আপনার রুট ও পছন্দের জায়গার জন্য')} onSeeAll={() => router.navigate('/safety')} />
          {lead ? <SafetyAlertCard a={lead} onPress={() => router.navigate('/safety')} /> : null}
          {rest.map((a) => (
            <SafetyAlertRow key={a.id} a={a} onPress={() => router.navigate('/safety')} />
          ))}
          {!alerts.length ? (
            <View style={{ backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, borderBottomWidth: 5, borderRadius: 24, padding: 16 }}>
              <Txt size={17} weight={700}>
                {alertsQ.isError ? t('আপডেট আনা যায়নি') : t('এখন কোনো সতর্কতা নেই')}
              </Txt>
              <Txt size={14.5} color={colors.text2}>
                {alertsQ.isError ? t('ইন্টারনেট দেখে একটু পরে আবার দেখুন') : t('নতুন কিছু হলে এখানে সবার আগে জানাব')}
              </Txt>
            </View>
          ) : null}
        </Reveal>
      </Pad>

      {/* 07 Best this month */}
      {bestThisMonth.length ? (
        <View style={{ gap: 14 }}>
          <Reveal>
            <Pad>
              <SectionHeader
                title={lang === 'bn' ? `${BN_MONTH_IN[month]} সেরা` : `Best in ${EN_MONTH[month]}`}
                subtitle={t(seasonLine(month))}
                onSeeAll={() => explore({ season: '1' })}
              />
            </Pad>
          </Reveal>
          <Carousel>
            {bestThisMonth.map((d, i) => (
              <Reveal key={d.slug} delay={Math.min(i, 2) * 120}>
                <MonthCard d={d} />
              </Reveal>
            ))}
          </Carousel>
        </View>
      ) : null}

      {/* 08 Hidden gems */}
      {gems.length ? (
        <Pad>
          <Reveal style={{ gap: 14 }}>
            <SectionHeader title={t('লুকানো রত্ন')} subtitle={t('কম ভিড়, বেশি সৌন্দর্য')} onSeeAll={() => explore({ gems: '1' })} />
            <GemFeature d={gems[0]} />
            {gems.length > 1 ? (
              <View style={{ flexDirection: 'row', gap: 12 }}>
                {gems.slice(1, 3).map((d) => (
                  <GemSmall key={d.slug} d={d} />
                ))}
                {gems.length === 2 ? <View style={{ flex: 1 }} /> : null}
              </View>
            ) : null}
          </Reveal>
        </Pad>
      ) : null}

      {/* 09 Nearby */}
      <Pad>
        <Reveal style={{ gap: 12 }}>
          <SectionHeader
            title={t('কাছাকাছি')}
            subtitle={
              loc.status !== 'granted'
                ? t('লোকেশন চালু করলে আপনার কাছের জায়গা দেখাব')
                : within.length
                  ? lang === 'bn'
                    ? `${loc.place ?? 'আপনার অবস্থান'} থেকে ${n(60)} কিমির মধ্যে`
                    : `Within 60 km of ${loc.place ?? 'you'}`
                  : t('আপনার সবচেয়ে কাছে')
            }
            onSeeAll={() => explore({ sort: 'near' })}
          />
          {nearby.map(({ d, km: k }) => (
            <NearbyRow key={d.slug} d={d} km={k} />
          ))}
        </Reveal>
      </Pad>

      {/* 10 Upcoming holiday */}
      {holiday ? (
        <Pad>
          <Reveal style={{ gap: 14 }}>
            <SectionHeader title={t('আসছে ছুটি')} link={t('ক্যালেন্ডার')} onSeeAll={() => explore({ season: '1' })} />
            <HolidayCard plan={holiday} ideas={all.filter((d) => isInSeason(d)).length} onIdeas={() => explore({ season: '1' })} />
          </Reveal>
        </Pad>
      ) : null}

      {/* 11 Community */}
      <Pad>
        <Reveal style={{ gap: 14 }}>
          <SectionHeader title={t('কমিউনিটি')} subtitle={t('ভ্রমণকারীদের সাম্প্রতিক পোস্ট')} onSeeAll={() => router.push('/community' as Href)} />
          {community[0] ? <CommunityCard post={community[0]} /> : <CommunityEmpty onPress={() => router.push('/community' as Href)} />}
        </Reveal>
      </Pad>

      {/* 12 Your next trip */}
      <Pad>
        <Reveal style={{ gap: 14 }}>
          <SectionHeader title={t('আপনার পরবর্তী ট্রিপ')} link={t('বিস্তারিত')} onSeeAll={() => router.navigate('/trips')} />
          <NextTripCard />
        </Reveal>
      </Pad>
    </TabScreen>
  );
}

/** Live results under the Home search box: tap a place, or see them all in Explore. */
function Suggestions({ items, query, onDone }: { items: Destination[]; query: string; onDone: () => void }) {
  const { t, lang, n } = useT();
  const found = searchDestinations(items, query) ?? [];
  return (
    <View
      style={{
        position: 'absolute',
        top: 64,
        left: -2,
        right: -2,
        backgroundColor: colors.surface,
        borderRadius: 22,
        borderWidth: 2,
        borderBottomWidth: 5,
        borderColor: colors.border,
        padding: 8,
        gap: 2,
        shadowColor: '#000',
        shadowOpacity: 0.12,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 8 },
        elevation: 8,
      }}
    >
      {found.length === 0 ? (
        <Txt size={15} color={colors.text2} style={{ padding: 12 }}>
          {t('কিছু পাওয়া যায়নি')}
        </Txt>
      ) : (
        found.slice(0, 4).map((d) => (
          <Pressable
            key={d.slug}
            onPress={() => {
              onDone();
              router.push({ pathname: '/destination/[slug]', params: { slug: d.slug } });
            }}
            accessibilityRole="button"
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              padding: 6,
              borderRadius: 16,
              backgroundColor: pressed ? colors.paper : 'transparent',
            })}
          >
            <Photo source={photoOf(d)} radius={12} style={{ width: 44, height: 44 }} />
            <View style={{ flex: 1 }}>
              <Txt size={16} weight={700} numberOfLines={1}>
                {d.name[lang]}
              </Txt>
              {d.region ? (
                <Txt size={13} color={colors.text3} numberOfLines={1}>
                  {d.region[lang]}
                </Txt>
              ) : null}
            </View>
          </Pressable>
        ))
      )}
      {found.length > 0 ? (
        <Pressable
          onPress={() => {
            explore({ q: query.trim() });
            onDone();
          }}
          accessibilityRole="button"
          style={{ paddingVertical: 10, alignItems: 'center' }}
        >
          <Txt size={15} weight={700} color={colors.teal}>
            {lang === 'bn' ? `সব ফলাফল দেখুন (${n(found.length)})` : `See all results (${found.length})`}
          </Txt>
        </Pressable>
      ) : null}
    </View>
  );
}
