/**
 * S14 Profile & passport, as in `TERRAVA App v3.dc.html`: header with share,
 * the digital travel passport (districts / countries / monthly streak),
 * badges, "যেতে চাই" saved places. Everything comes from the traveller's own
 * check-ins (place_visits), posts and trips; nothing is made up.
 */
import { router, type Href } from 'expo-router';
import { BookMarked, ChevronDown, Compass, Heart, Info, Plus, Languages, LogIn, LogOut, MoonStar, Sun as SunIcon, ShieldCheck, Siren, SlidersHorizontal, Sparkles, UsersRound, type LucideIcon } from 'lucide-react-native';
import { useState, type ComponentType, type ReactNode } from 'react';
import { ActivityIndicator, Modal, Platform, Pressable, ScrollView, Share, View } from 'react-native';
import Reanimated, { FadeInDown, FadeOut, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { DestinationRow } from '@/components/DestinationRow';
import { APP_TEAM, APP_VERSION } from '@/config';
import { Image } from 'expo-image';

import { Photo } from '@/components/home';
import {
  CameraIcon,
  CheckIcon,
  ChevronRightIcon,
  FlameIcon,
  GlobeIcon,
  HillsIcon,
  HistoryIcon,
  ImageIcon,
  IslandIcon,
  MapFoldIcon,
  PencilIcon,
  PinIcon,
  SeaSunIcon,
  ShareIcon,
  SparkleIcon,
  TeaIcon,
  UsersIcon,
} from '@/components/icons';
import { Pad, TabScreen } from '@/components/Screen';
import { TRAVEL_STYLE_ICON } from '@/components/travelStyle';
import { Txt } from '@/components/Txt';
import { Avatar, Button3D, Card, SectionHeader } from '@/components/ui';
import { toBanglaDigits, useLangStore, useT } from '@/i18n';
import { signOut, useSession } from '@/services/auth';
import { photoOf, useDestinations, type Destination } from '@/services/destinations';
import { cardFileUrl, useMyCards } from '@/services/shareCards';
import { useMyLocation } from '@/services/location';
import { badges, passportStats, useActivityCounts, useDistricts, useVisits, type Badge, type BadgeKey, type PassportStats } from '@/services/passport';
import { THEMES, TRAVEL_STYLES, pickPhoto, useProfile, useSetPhoto, type Profile as ProfileRow, type ThemeKey } from '@/services/profile';
import { useSavedIds } from '@/services/saved';
import { switchScheme, useTheme } from '@/store/theme';
import { colors, radius, live, themed } from '@/theme/tokens';

type IconC = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

const BADGE_ICON: Record<BadgeKey, IconC> = {
  hills: HillsIcon,
  sea: SeaSunIcon,
  report: CameraIcon,
  divisions: MapFoldIcon,
  history: HistoryIcon,
  islands: IslandIcon,
  tea: TeaIcon,
  leader: UsersIcon,
  districts: PinIcon,
};


export default function Profile() {
  const { t, lang, n } = useT();
  const toggleLang = useLangStore((s) => s.toggle);
  const session = useSession();
  const profile = useProfile().data;
  const loc = useMyLocation();
  const saved = useSavedIds();
  const { data } = useDestinations();
  const visits = useVisits().data ?? [];
  const districts = useDistricts().data ?? [];
  const activity = useActivityCounts().data ?? { reports: 0, groupsLed: 0 };
  const [sheet, setSheet] = useState<null | 'districts' | 'badges'>(null);
  const [allSaved, setAllSaved] = useState(false);

  const items = data?.items ?? [];
  const stats = passportStats(visits, items, districts);
  const list = badges(stats, activity, lang);
  const earned = list.filter((b) => b.earned).length;
  const savedPlaces = items.filter((d) => d.id && saved.data?.has(d.id));

  const since = profile ? new Date(profile.createdAt).getFullYear() : null;
  const home = profile?.homeArea ?? (loc.status === 'granted' ? loc.place?.split(',').pop()?.trim() : null) ?? '';
  const subtitle = since
    ? [home, lang === 'bn' ? `${toBanglaDigits(String(since))} থেকে ভ্রমণ করছেন` : `travelling since ${since}`].filter(Boolean).join(' · ')
    : home;

  const share = () =>
    Share.share({
      message:
        lang === 'bn'
          ? `আমার TERRAVA ট্রাভেল পাসপোর্ট: ৬৪ জেলার মধ্যে ${n(stats.districts.size)}টি, ${n(stats.divisions.size)}টি বিভাগ, ${n(earned)}টি ব্যাজ।`
          : `My TERRAVA travel passport: ${stats.districts.size} of 64 districts, ${stats.divisions.size} divisions, ${earned} badges.`,
    });

  if (!session) {
    return (
      <TabScreen>
        <Pad gap={18}>
          <Txt size={34} weight={700}>
            {t('প্রোফাইল')}
          </Txt>
          <Card style={{ gap: 12 }}>
            <Txt size={20} weight={700}>
              {t('আপনার ভ্রমণ এক জায়গায়')}
            </Txt>
            <Txt size={15} color={colors.text2}>
              {t('সাইন ইন করলে পছন্দের জায়গা সেভ, ট্রিপ প্ল্যান আর গ্রুপে যোগ দিতে পারবেন।')}
            </Txt>
            <Button3D label={t('সাইন ইন করুন')} icon={LogIn} tone="ink" onPress={() => router.push('/sign-in')} />
          </Card>
          <Settings onLang={toggleLang} />
        </Pad>
      </TabScreen>
    );
  }

  return (
    <TabScreen>
      <Pad gap={18}>
        {/* Header: theme band, photo, name, @handle, bio, chips */}
        <ProfileHeader
          profile={profile}
          subtitle={subtitle}
          onEdit={() => router.push('/profile-edit' as Href)}
          onShare={share}
        />

        <PassportCard stats={stats} theme={profile?.theme ?? 'lime'} onPress={() => setSheet('districts')} />

        <MyShareCards lastSlug={stats.places[0]?.slug} />

        {/* Badges */}
        <View style={{ gap: 12 }}>
          <SectionHeader
            title={t('অর্জন')}
            subtitle={lang === 'bn' ? `${n(list.length)}টির মধ্যে ${n(earned)}টি পেয়েছেন` : `${earned} of ${list.length} earned`}
            onSeeAll={() => setSheet('badges')}
          />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            {list.slice(0, 4).map((b) => (
              <BadgeDot key={b.key} b={b} onPress={() => setSheet('badges')} />
            ))}
          </View>
        </View>

        {/* Want to go */}
        <View style={{ gap: 12 }}>
          <SectionHeader
            title={t('যেতে চাই')}
            subtitle={lang === 'bn' ? `${n(savedPlaces.length)}টি জায়গা` : `${savedPlaces.length} places`}
            onSeeAll={savedPlaces.length > 3 ? () => setAllSaved((v) => !v) : undefined}
            link={allSaved ? t('কম দেখুন') : undefined}
          />
          {savedPlaces.length === 0 ? (
            <Pressable
              onPress={() => router.navigate('/explore')}
              accessibilityRole="button"
              style={{ padding: 18, borderRadius: 20, borderWidth: 2, borderStyle: 'dashed', borderColor: themed('#D3D0C6', '#2C4740'), alignItems: 'center', gap: 4 }}
            >
              <Txt size={16} weight={700}>
                {t('এখনো কিছু সেভ করেননি')}
              </Txt>
              <Txt size={14} color={colors.text2} align="center">
                {t('গন্তব্যের সেভ বাটনে চাপলে এখানে জমা হবে।')}
              </Txt>
            </Pressable>
          ) : allSaved ? (
            savedPlaces.map((d) => <DestinationRow key={d.slug} d={d} />)
          ) : (
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {savedPlaces.slice(0, 3).map((d) => (
                <SavedTile key={d.slug} d={d} />
              ))}
              {Array.from({ length: Math.max(0, 3 - savedPlaces.length) }).map((_, i) => (
                <View key={i} style={{ flex: 1 }} />
              ))}
            </View>
          )}
        </View>

        {/* Places I've been */}
        {stats.places.length ? (
          <View style={{ gap: 12 }}>
            <SectionHeader title={t('যেখানে গিয়েছি')} subtitle={lang === 'bn' ? `${n(stats.places.length)}টি চেক-ইন` : `${stats.places.length} check-ins`} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {stats.places.map((d) => {
                const v = visits.find((x) => x.destinationId === d.id);
                return (
                  <Pressable
                    key={d.slug}
                    onPress={() => router.push({ pathname: '/destination/[slug]', params: { slug: d.slug } })}
                    accessibilityRole="button"
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 6,
                      height: 40,
                      paddingHorizontal: 14,
                      borderRadius: 20,
                      backgroundColor: v?.verified ? colors.limeTint : colors.surface,
                      borderWidth: 2,
                      borderColor: v?.verified ? colors.limeDark : colors.border,
                    }}
                  >
                    {v?.verified ? <CheckIcon size={15} color={colors.text} strokeWidth={3} /> : null}
                    <Txt size={15} weight={600} numberOfLines={1}>
                      {d.name[lang]}
                    </Txt>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        <Settings onLang={toggleLang} signedIn />
      </Pad>

      <DistrictsSheet open={sheet === 'districts'} onClose={() => setSheet(null)} stats={stats} />
      <BadgesSheet open={sheet === 'badges'} onClose={() => setSheet(null)} list={list} />
    </TabScreen>
  );
}

function ProfileHeader({ profile, subtitle, onEdit, onShare }: { profile: ProfileRow | null | undefined; subtitle: string; onEdit: () => void; onShare: () => void }) {
  const { t, lang } = useT();
  const setPhoto = useSetPhoto();
  const [photoSheet, setPhotoSheet] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [photoErr, setPhotoErr] = useState(false);
  // iOS can't show the photo picker while the sheet is still closing, so wait for
  // its fade-out to finish before opening it.
  const ask = (camera: boolean) => {
    setPhotoSheet(false);
    setTimeout(() => void choose(camera), Platform.OS === 'ios' ? 550 : 0);
  };
  const choose = async (camera: boolean) => {
    setPhotoErr(false);
    try {
      const picked = await pickPhoto(camera);
      if (!picked) return;
      setPreview(picked.uri);
      await setPhoto.mutateAsync(picked);
    } catch {
      setPhotoErr(true);
    } finally {
      setPreview(null);
    }
  };
  const th = THEMES[profile?.theme ?? 'lime'];
  const style = TRAVEL_STYLES.find((s) => s.key === profile?.travelStyle);
  const chips: { icon: LucideIcon; label: string }[] = [
    ...(style ? [{ icon: TRAVEL_STYLE_ICON[style.key], label: t(style.label) }] : []),
    ...(profile?.dreamDestination ? [{ icon: Sparkles, label: `${lang === 'bn' ? 'স্বপ্ন' : 'Dream'}: ${profile.dreamDestination}` }] : []),
  ];
  return (
    <View style={{ gap: 14 }}>
      <View style={{ borderRadius: 32, overflow: 'hidden', backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, borderBottomWidth: 6 }}>
        {/* Theme band with drifting contour lines */}
        <View style={{ height: 92, backgroundColor: th.band }}>
          <Svg width="100%" height="92" viewBox="0 0 360 92" preserveAspectRatio="none" style={{ position: 'absolute' }}>
            {[0, 1, 2, 3].map((i) => (
              <Path
                key={i}
                d={`M-10 ${70 - i * 16} C 60 ${40 - i * 16}, 120 ${95 - i * 16}, 190 ${60 - i * 16} S 300 ${30 - i * 14}, 380 ${55 - i * 16}`}
                stroke={th.on}
                strokeOpacity={0.16}
                strokeWidth={2}
                fill="none"
              />
            ))}
          </Svg>
          <View style={{ position: 'absolute', right: 12, top: 12, flexDirection: 'row', gap: 8 }}>
            <RoundBtn onPress={onShare} label={t('শেয়ার করুন')}>
              <ShareIcon size={19} color={colors.text} strokeWidth={2.1} />
            </RoundBtn>
          </View>
        </View>
        <View style={{ paddingHorizontal: 18, paddingBottom: 18 }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: -48 }}>
            <Pressable onPress={() => setPhotoSheet(true)} accessibilityRole="button" accessibilityLabel={t('ছবি বদলান')}>
              <Avatar id={preview ?? profile?.avatar ?? 'av-1'} diameter={96} ring={colors.white} />
              {setPhoto.isPending ? (
                <View style={{ position: 'absolute', inset: 0, borderRadius: 48, backgroundColor: 'rgba(20,21,24,0.45)', alignItems: 'center', justifyContent: 'center' }}>
                  <ActivityIndicator color={colors.lime} />
                </View>
              ) : null}
              <View
                style={{
                  position: 'absolute',
                  right: 0,
                  bottom: 2,
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: colors.ink,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: 3,
                  borderColor: colors.white,
                }}
              >
                <CameraIcon size={15} color={colors.lime} strokeWidth={2.4} />
              </View>
            </Pressable>
            <Pressable
              onPress={onEdit}
              accessibilityRole="button"
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                height: 42,
                paddingHorizontal: 16,
                borderRadius: 21,
                backgroundColor: colors.ink,
                transform: [{ scale: pressed ? 0.95 : 1 }],
              })}
            >
              <PencilIcon size={16} color={colors.lime} strokeWidth={2.4} />
              <Txt size={15} weight={700} color={colors.white}>
                {t('এডিট')}
              </Txt>
            </Pressable>
          </View>
          <View style={{ marginTop: 10, gap: 2 }}>
            <Txt size={26} weight={800} numberOfLines={1}>
              {profile ? (profile.nameFromEmail ? t('নাম যোগ করুন') : profile.displayName) : '…'}
            </Txt>
            {profile?.username ? (
              <Txt size={15} weight={600} color={th.accent === colors.lime ? colors.teal : th.accent}>
                {`@${profile.username}`}
              </Txt>
            ) : null}
            {subtitle ? (
              <Txt size={14.5} color={colors.text3} numberOfLines={1}>
                {subtitle}
              </Txt>
            ) : null}
          </View>
          {photoErr ? (
            <Txt size={13.5} weight={600} color={colors.red} style={{ marginTop: 8 }}>
              {t('ছবি আপলোড হয়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।')}
            </Txt>
          ) : null}
          {profile?.bio ? (
            <Pressable onPress={onEdit} accessibilityRole="button" accessibilityLabel={t('নিজের সম্পর্কে')}>
              <Txt size={15.5} color={colors.text2} style={{ marginTop: 10 }}>
                {profile.bio}
              </Txt>
            </Pressable>
          ) : profile ? (
            <Pressable
              onPress={onEdit}
              accessibilityRole="button"
              style={{ marginTop: 12, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, height: 38, borderRadius: 19, borderWidth: 2, borderStyle: 'dashed', borderColor: colors.borderStrong }}
            >
              <PencilIcon size={14} color={colors.text2} strokeWidth={2.3} />
              <Txt size={14.5} weight={600} color={colors.text2}>
                {t('নিজের সম্পর্কে কিছু লিখুন')}
              </Txt>
            </Pressable>
          ) : null}
          {chips.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
              {chips.map((c) => (
                <View key={c.label} style={{ height: 34, paddingHorizontal: 12, borderRadius: 17, backgroundColor: colors.paper, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <c.icon size={15} color={colors.teal} strokeWidth={2.3} />
                  <Txt size={14} weight={600} numberOfLines={1}>
                    {c.label}
                  </Txt>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      </View>
      <Modal visible={photoSheet} transparent animationType="fade" onRequestClose={() => setPhotoSheet(false)}>
        <Pressable onPress={() => setPhotoSheet(false)} style={{ flex: 1, backgroundColor: 'rgba(20,21,24,0.45)', justifyContent: 'flex-end', padding: 16 }}>
          <View style={{ backgroundColor: colors.paper, borderRadius: 28, padding: 16, gap: 10, marginBottom: 20 }}>
            <Txt size={19} weight={800} style={{ paddingHorizontal: 4 }}>
              {t('প্রোফাইলের ছবি')}
            </Txt>
            <Button3D label={t('গ্যালারি থেকে বাছুন')} icon={ImageIcon} tone="ink" onPress={() => ask(false)} />
            {Platform.OS !== 'web' ? <Button3D label={t('ক্যামেরায় তুলুন')} icon={CameraIcon} tone="white" onPress={() => ask(true)} /> : null}
            <Button3D label={t('অবতার বা অন্য কিছু বদলান')} tone="white" onPress={() => {
              setPhotoSheet(false);
              onEdit();
            }} />
          </View>
        </Pressable>
      </Modal>
      {profile && (profile.nameFromEmail || !profile.bio || profile.avatar === 'av-1') ? (
        <Pressable
          onPress={onEdit}
          accessibilityRole="button"
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.limeTint, borderRadius: 22, padding: 14 }}
        >
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' }}>
            <SparkleIcon size={20} color={colors.ink} strokeWidth={2.2} />
          </View>
          <View style={{ flex: 1 }}>
            <Txt size={16} weight={700}>
              {t('প্রোফাইল সম্পূর্ণ করুন')}
            </Txt>
            <Txt size={13.5} color={colors.text2}>
              {[profile.nameFromEmail && t('নাম'), profile.avatar === 'av-1' && t('ছবি'), !profile.bio && t('পরিচিতি')].filter(Boolean).join(' · ')}
            </Txt>
          </View>
          <ChevronRightIcon size={20} color={colors.text} strokeWidth={2.3} />
        </Pressable>
      ) : null}
    </View>
  );
}

function RoundBtn({ onPress, label, children }: { onPress: () => void; label: string; children: ReactNode }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({
        width: 42,
        height: 42,
        borderRadius: 21,
        backgroundColor: 'rgba(255,255,255,0.9)',
        alignItems: 'center',
        justifyContent: 'center',
        transform: [{ scale: pressed ? 0.92 : 1 }],
      })}
    >
      {children}
    </Pressable>
  );
}

/** Profile → the trip share cards this traveller made: a "new card" tile, then saved cards (tap to reopen). */
function MyShareCards({ lastSlug }: { lastSlug?: string }) {
  const { t, lang, n } = useT();
  const cards = useMyCards();
  const list = cards.data ?? [];
  const tileW = 118;
  const tileH = (tileW * 1350) / 1080;
  return (
    <View style={{ gap: 12 }}>
      <SectionHeader
        title={t('শেয়ার কার্ড')}
        subtitle={list.length ? (lang === 'bn' ? `${n(list.length)}টি কার্ড` : `${list.length} cards`) : t('ট্রিপ শেষে বানান, বন্ধুদের পাঠান')}
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 4 }} style={{ marginHorizontal: -4 }}>
        <Pressable
          onPress={() => router.push({ pathname: '/share-card', params: lastSlug ? { slug: lastSlug } : {} } as Href)}
          accessibilityRole="button"
          accessibilityLabel={t('নতুন শেয়ার কার্ড বানান')}
          style={({ pressed }) => ({
            width: tileW,
            height: tileH,
            marginLeft: 4,
            borderRadius: 16,
            backgroundColor: colors.teal,
            borderBottomWidth: 5,
            borderBottomColor: colors.deepGreen,
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            padding: 10,
            transform: [{ scale: pressed ? 0.97 : 1 }],
          })}
        >
          <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' }}>
            <Plus size={24} color={colors.ink} strokeWidth={2.8} />
          </View>
          <Txt size={14.5} weight={800} color={colors.white} align="center">
            {t('নতুন কার্ড')}
          </Txt>
        </Pressable>
        {list.map((c) => (
          <Pressable
            key={c.id}
            onPress={() => router.push({ pathname: '/share-card', params: { id: c.id } } as Href)}
            accessibilityRole="button"
            accessibilityLabel={c.title}
            style={({ pressed }) => ({ width: tileW, height: tileH, borderRadius: 16, overflow: 'hidden', backgroundColor: colors.border, transform: [{ scale: pressed ? 0.97 : 1 }] })}
          >
            {c.imagePath ? <Image source={{ uri: cardFileUrl(c.imagePath) }} style={{ width: tileW, height: tileH }} contentFit="cover" transition={200} /> : null}
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

function PassportCard({ stats, theme, onPress }: { stats: PassportStats; theme: ThemeKey; onPress: () => void }) {
  const th = THEMES[theme];
  const { t, n } = useT();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={t('ডিজিটাল ট্রাভেল পাসপোর্ট')}>
      {({ pressed }) => (
        <View style={{ paddingBottom: pressed ? 2 : 6, marginTop: pressed ? 4 : 0 }}>
          <View style={{ position: 'absolute', left: 0, right: 0, top: 6, bottom: 0, borderRadius: 30, backgroundColor: '#000' }} />
          <View style={{ backgroundColor: colors.ink, borderRadius: 30, overflow: 'hidden' }}>
            <View style={{ backgroundColor: theme === 'ink' ? colors.lime : th.band, paddingVertical: 14, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Txt size={17} weight={700} color={theme === 'ink' ? colors.ink : th.on}>
                {t('ডিজিটাল ট্রাভেল পাসপোর্ট')}
              </Txt>
              <GlobeIcon size={24} color={theme === 'ink' ? colors.ink : th.on} strokeWidth={2.1} />
            </View>
            <View style={{ paddingVertical: 18, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'flex-end', gap: 12 }}>
              <View style={{ flex: 1.3 }}>
                <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
                  <Txt size={48} weight={800} color={colors.white} style={{ lineHeight: 52 }}>
                    {n(stats.districts.size)}
                  </Txt>
                  <Txt size={20} weight={600} color="#A3A6AC">
                    {` / ${n(64)}`}
                  </Txt>
                </View>
                <Txt size={15} color="#A3A6AC">
                  {t('জেলা')}
                </Txt>
              </View>
              <View style={{ flex: 1 }}>
                <Txt size={36} weight={800} color={colors.white} style={{ lineHeight: 40 }}>
                  {n(stats.countries)}
                </Txt>
                <Txt size={15} color="#A3A6AC">
                  {t('দেশ')}
                </Txt>
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Txt size={36} weight={800} color={colors.lime} style={{ lineHeight: 40 }}>
                    {n(stats.streak)}
                  </Txt>
                  <FlameIcon size={24} color={colors.lime} strokeWidth={2.2} />
                </View>
                <Txt size={15} color="#A3A6AC">
                  {t('মাস টানা')}
                </Txt>
              </View>
            </View>
          </View>
        </View>
      )}
    </Pressable>
  );
}

function BadgeDot({ b, onPress }: { b: Badge; onPress: () => void }) {
  const Icon = BADGE_ICON[b.key];
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={b.label} style={{ width: 82, alignItems: 'center', gap: 8 }}>
      <View
        style={{
          width: 72,
          height: 72,
          borderRadius: 36,
          backgroundColor: b.earned ? b.color : themed('#E9E7E0', '#1C352E'),
          borderBottomWidth: 6,
          borderBottomColor: b.earned ? 'rgba(0,0,0,0.14)' : 'rgba(0,0,0,0.04)',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon size={32} color={b.earned ? colors.ink : themed('#A3A6AC', '#6F857C')} strokeWidth={2.1} />
      </View>
      <Txt size={14.5} weight={600} align="center" color={b.earned ? colors.text : colors.text2} numberOfLines={2}>
        {b.label}
      </Txt>
    </Pressable>
  );
}

function SavedTile({ d }: { d: Destination }) {
  const { lang } = useT();
  return (
    <Pressable onPress={() => router.push({ pathname: '/destination/[slug]', params: { slug: d.slug } })} accessibilityRole="button" style={{ flex: 1, gap: 6, minWidth: 0 }}>
      <Photo source={photoOf(d)} radius={20} style={{ height: 96 }} />
      <Txt size={15.5} weight={600} numberOfLines={1}>
        {d.name[lang]}
      </Txt>
    </Pressable>
  );
}

function Settings({ onLang, signedIn }: { onLang: () => void; signedIn?: boolean }) {
  const { t, lang } = useT();
  const scheme = useTheme((s) => s.scheme);
  const [about, setAbout] = useState(false);
  return (
    <View style={{ gap: 10, marginTop: 6 }}>
      <Txt size={23} weight={700}>
        {t('সেটিংস')}
      </Txt>
      <Row icon={SlidersHorizontal} label={t('ভ্রমণের পছন্দ বদলান')} onPress={() => router.push('/preferences')} />
      <Row icon={Languages} label={lang === 'bn' ? 'Switch to English' : 'বাংলায় দেখুন'} onPress={onLang} />
      <Row icon={MoonStar} label={t('ডার্ক মোড')} onPress={() => switchScheme()} right={<NightSwitch on={scheme === 'dark'} />} />
      <Row icon={Info} label={t('অ্যাপ সম্পর্কে')} onPress={() => setAbout(true)} />
      {signedIn ? <Row icon={LogOut} label={t('সাইন আউট')} onPress={() => signOut()} danger /> : null}
      <AboutSheet open={about} onClose={() => setAbout(false)} />
    </View>
  );
}

/** A small lime switch: the knob carries a moon at night. */
function NightSwitch({ on }: { on: boolean }) {
  return (
    <View
      style={{
        width: 54,
        height: 32,
        borderRadius: 16,
        padding: 3,
        backgroundColor: on ? colors.lime : colors.cream,
        borderWidth: 2,
        borderColor: on ? colors.limeDark : colors.borderStrong,
        alignItems: on ? 'flex-end' : 'flex-start',
      }}
    >
      <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: on ? colors.deepGreen : colors.surface, alignItems: 'center', justifyContent: 'center' }}>
        {on ? <MoonStar size={13} color={colors.lime} strokeWidth={2.4} /> : <SunIcon size={13} color={colors.text3} strokeWidth={2.4} />}
      </View>
    </View>
  );
}

function Row({ icon: Icon, label, onPress, danger, right }: { icon: typeof LogOut; label: string; onPress: () => void; danger?: boolean; right?: ReactNode }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => ({
        minHeight: 56,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: 18,
        borderRadius: radius.lg,
        backgroundColor: colors.surface,
        borderWidth: 2,
        borderBottomWidth: 4,
        borderColor: colors.border,
        transform: [{ scale: pressed ? 0.98 : 1 }],
      })}
    >
      <Icon size={20} color={danger ? colors.red : colors.text} />
      <Txt size={16} weight={600} color={danger ? colors.red : colors.text}>
        {label}
      </Txt>
      {right ? <View style={{ marginLeft: 'auto' }}>{right}</View> : null}
    </Pressable>
  );
}

function SheetFrame({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const { t } = useT();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(20,21,24,0.4)' }} accessibilityLabel={t('বন্ধ করুন')} />
      <View style={{ maxHeight: '82%', backgroundColor: colors.paper, borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingTop: 10, paddingBottom: insets.bottom + 16 }}>
        <View style={{ alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: themed('#D3D0C6', '#2C4740') }} />
        <Txt size={23} weight={700} style={{ paddingHorizontal: 20, marginTop: 12, marginBottom: 6 }}>
          {title}
        </Txt>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 12, gap: 14 }}>{children}</ScrollView>
      </View>
    </Modal>
  );
}

function DistrictsSheet({ open, onClose, stats }: { open: boolean; onClose: () => void; stats: PassportStats }) {
  const { t, lang, n } = useT();
  const districts = useDistricts().data ?? [];
  const divisions = [...new Set(districts.map((d) => d.division.en))].sort();
  return (
    <SheetFrame open={open} onClose={onClose} title={lang === 'bn' ? `৬৪ জেলার মধ্যে ${n(stats.districts.size)}টি` : `${stats.districts.size} of 64 districts`}>
      <Txt size={15} color={colors.text2}>
        {t('কোনো জায়গার পেজে "আমি এখানে গিয়েছি" চাপলে জেলাটি পাসপোর্টে যোগ হয়।')}
      </Txt>
      {divisions.map((div) => {
        const list = districts.filter((d) => d.division.en === div);
        const got = list.filter((d) => stats.districts.has(d.slug)).length;
        return (
          <View key={div} style={{ gap: 8 }}>
            <Txt size={17} weight={700}>
              {`${list[0].division[lang]} · ${n(got)}/${n(list.length)}`}
            </Txt>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {list.map((d) => {
                const on = stats.districts.has(d.slug);
                return (
                  <View
                    key={d.slug}
                    style={{
                      height: 34,
                      paddingHorizontal: 12,
                      borderRadius: 17,
                      justifyContent: 'center',
                      backgroundColor: on ? colors.lime : colors.surface,
                      borderWidth: 2,
                      borderColor: on ? colors.limeDark : colors.border,
                    }}
                  >
                    <Txt size={14} weight={on ? 700 : 500} color={on ? colors.ink : colors.text2}>
                      {d.name[lang]}
                    </Txt>
                  </View>
                );
              })}
            </View>
          </View>
        );
      })}
    </SheetFrame>
  );
}

function BadgesSheet({ open, onClose, list }: { open: boolean; onClose: () => void; list: Badge[] }) {
  const { t, n } = useT();
  return (
    <SheetFrame open={open} onClose={onClose} title={t('অর্জন')}>
      {list.map((b) => {
        const Icon = BADGE_ICON[b.key];
        return (
          <View
            key={b.key}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 14,
              backgroundColor: colors.surface,
              borderRadius: 22,
              borderWidth: 2,
              borderColor: colors.border,
              padding: 12,
            }}
          >
            <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: b.earned ? b.color : themed('#E9E7E0', '#1C352E'), alignItems: 'center', justifyContent: 'center' }}>
              <Icon size={26} color={b.earned ? colors.ink : themed('#A3A6AC', '#6F857C')} strokeWidth={2.1} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Txt size={17} weight={700}>
                {b.label}
              </Txt>
              <Txt size={14} color={colors.text2}>
                {b.how}
              </Txt>
              <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.border, marginTop: 6, overflow: 'hidden' }}>
                <View style={{ width: `${(b.have / b.need) * 100}%`, height: 6, backgroundColor: b.earned ? colors.teal : colors.limeDark }} />
              </View>
            </View>
            <Txt size={15} weight={700} color={b.earned ? colors.teal : colors.text3}>
              {`${n(b.have)}/${n(b.need)}`}
            </Txt>
          </View>
        );
      })}
    </SheetFrame>
  );
}

const ABOUT_POINTS: [LucideIcon, string, string][] = live(() => ([
  [Compass, colors.limeTint, 'বাংলাদেশের ২৩০+ ঘোরার জায়গা, ছবি, মৌসুম আর পথের তথ্য'],
  [ShieldCheck, colors.okTint, 'লাইভ আবহাওয়া, বায়ুর মান, ভূমিকম্প ও দুর্যোগ সতর্কতা'],
  [Sparkles, colors.infoTint, 'AI ট্রাভেল অ্যাসিস্ট্যান্ট ও এক মিনিটে ট্রিপ প্ল্যান'],
  [UsersRound, colors.warnTint, 'গ্রুপ ট্রিপ: লাইভ ম্যাপ, চ্যাট, হাজিরা, খরচের হিসাব'],
  [Siren, '#FBE1E2', 'SOS: ৯৯৯-এ কল, বিশ্বস্ত মানুষদের লোকেশনসহ বার্তা'],
  [BookMarked, colors.limeTint, 'ডিজিটাল ট্রাভেল পাসপোর্ট: জেলা, ব্যাজ আর স্মৃতি'],
]));

const MAKERS: { name: string; initials: string; bg: string; fg: string }[] = [
  { name: 'Yousuf H Faysal', initials: 'YF', bg: colors.lime, fg: colors.ink },
  { name: 'Israt Jahan', initials: 'IJ', bg: '#E0393E', fg: colors.white },
  { name: 'Rayhan Ahmed', initials: 'RA', bg: colors.teal, fg: colors.limeBright },
];

/** About → who made it: a dropdown that opens into a short love letter to Bangladesh and the three makers. */
function MadeBy() {
  const { t, n } = useT();
  const [open, setOpen] = useState(false);
  const turn = useSharedValue(0);
  const chevron = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value * 180}deg` }] }));
  const toggle = () => {
    turn.value = withTiming(open ? 0 : 1, { duration: 260 });
    setOpen(!open);
  };
  return (
    <View style={{ backgroundColor: colors.deepGreen, borderRadius: 24, overflow: 'hidden', borderBottomWidth: 6, borderBottomColor: '#03352E' }}>
      <Pressable onPress={toggle} accessibilityRole="button" accessibilityState={{ expanded: open }} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16 }}>
        {/* the flag, drawn: green field, red sun a little left of centre */}
        <View style={{ width: 52, height: 38, borderRadius: 8, backgroundColor: '#006A4E', justifyContent: 'center', paddingLeft: 13, borderWidth: 2, borderColor: 'rgba(255,255,255,0.18)' }}>
          <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: '#F42A41' }} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt size={13} weight={700} color="#9FD3C7">
            {t('তৈরি করেছে')}
          </Txt>
          <Txt size={19} weight={800} color={colors.white}>
            {`${APP_TEAM} · ${n(MAKERS.length)} ${t('জন')}`}
          </Txt>
        </View>
        <Reanimated.View style={[{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' }, chevron]}>
          <ChevronDown size={20} color={colors.ink} strokeWidth={2.6} />
        </Reanimated.View>
      </Pressable>
      {open ? (
        <Reanimated.View entering={FadeInDown.duration(280)} exiting={FadeOut.duration(150)} style={{ paddingHorizontal: 16, paddingBottom: 18, gap: 14 }}>
          <View style={{ height: 1, backgroundColor: 'rgba(255,255,255,0.12)' }} />
          <Txt size={15.5} color="#E4F1EC" style={{ lineHeight: 25 }}>
            {t('এক টুকরো সবুজ, মাঝখানে লাল সূর্য, আর ছাপ্পান্ন হাজার বর্গমাইল জুড়ে অগণিত গল্প। পাহাড়ের গায়ে জমে থাকা মেঘ, হাওরের থইথই জল, সুন্দরবনের নিস্তব্ধতা, সমুদ্রের অবিরাম ঢেউ। আমরা চেয়েছি মানুষ এই দেশটাকে নতুন চোখে দেখুক, নিরাপদে ঘুরুক, আর আরেকবার ভালোবাসুক।')}
          </Txt>
          <Txt size={16.5} weight={800} color={colors.lime} style={{ lineHeight: 25 }}>
            {t('এই অ্যাপ আমাদের দেশের প্রতি ভালোবাসার একটা চিঠি, কোড দিয়ে লেখা।')}
          </Txt>
          <View style={{ gap: 10 }}>
            {MAKERS.map((m) => (
              <View key={m.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: 'rgba(255,255,255,0.07)', borderRadius: 18, padding: 10 }}>
                <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: m.bg, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'rgba(255,255,255,0.25)' }}>
                  <Txt size={15} font="label" weight={800} color={m.fg}>
                    {m.initials}
                  </Txt>
                </View>
                <Txt size={17} weight={700} color={colors.white} style={{ flex: 1 }}>
                  {m.name}
                </Txt>
                <Heart size={16} color="#F42A41" fill="#F42A41" />
              </View>
            ))}
          </View>
        </Reanimated.View>
      ) : null}
    </View>
  );
}

/** Profile → About: logo, version, what the app does, who made it, data credits. */
function AboutSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, lang } = useT();
  return (
    <SheetFrame open={open} onClose={onClose} title={t('অ্যাপ সম্পর্কে')}>
      <View style={{ backgroundColor: colors.ink, borderRadius: 28, padding: 22, alignItems: 'center', gap: 10, borderBottomWidth: 6, borderBottomColor: '#000' }}>
        <View style={{ width: 96, height: 96, borderRadius: 28, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
          <Image source={require('../../../assets/brand/terrava-icon.webp')} style={{ width: 96, height: 96 }} contentFit="cover" />
        </View>
        <Image source={require('../../../assets/brand/terrava-wordmark.png')} style={{ width: 176, height: 44, marginTop: 4 }} contentFit="contain" tintColor={colors.white} accessibilityLabel="TERRAVA" />
        <Txt size={15} color="#C9CBCF" align="center">
          {t('বাংলাদেশ ঘুরে দেখার নিরাপদ, স্মার্ট সঙ্গী')}
        </Txt>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
          <View style={{ paddingHorizontal: 14, height: 34, borderRadius: 17, backgroundColor: colors.lime, justifyContent: 'center' }}>
            <Txt color={colors.ink} size={14.5} weight={800}>
              {lang === 'bn' ? `ভার্সন ${toBanglaDigits(APP_VERSION)}` : `Version ${APP_VERSION}`}
            </Txt>
          </View>
          <View style={{ paddingHorizontal: 14, height: 34, borderRadius: 17, backgroundColor: colors.darkRaised, justifyContent: 'center' }}>
            <Txt size={14.5} weight={800} color={colors.lime}>
              {APP_TEAM}
            </Txt>
          </View>
        </View>
      </View>

      <View style={{ gap: 10 }}>
        {ABOUT_POINTS.map(([Icon, tint, text]) => (
          <View key={text} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: 18, borderWidth: 2, borderColor: colors.border, padding: 12 }}>
            <View style={{ width: 40, height: 40, borderRadius: 13, backgroundColor: tint, alignItems: 'center', justifyContent: 'center' }}>
              <Icon size={20} color={colors.text} strokeWidth={2.1} />
            </View>
            <Txt size={15} weight={600} style={{ flex: 1 }}>
              {t(text)}
            </Txt>
          </View>
        ))}
      </View>

      <MadeBy />

      <Txt size={12.5} color={colors.text3}>
        {t('তথ্যসূত্র: OpenStreetMap ও MapTiler (ম্যাপ), Open-Meteo (আবহাওয়া), USGS, NASA EONET ও GIBS, GDACS (দুর্যোগ ও স্যাটেলাইট), উইকিপিডিয়া (জায়গার বিবরণ), Groq (AI)।')}
      </Txt>
      <View style={{ alignItems: 'center', gap: 6 }}>
        <Image source={require('../../../assets/brand/terrava-wordmark.png')} style={{ width: 96, height: 24 }} contentFit="contain" tintColor={colors.text4} accessibilityLabel="TERRAVA" />
        <Txt size={12.5} color={colors.text4} align="center">
          {`${APP_VERSION} · ${APP_TEAM} · © ${new Date().getFullYear()}`}
        </Txt>
      </View>
    </SheetFrame>
  );
}
