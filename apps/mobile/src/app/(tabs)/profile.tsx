/**
 * S14 Profile & passport, as in `TERRAVA App v3.dc.html`: header with share,
 * the digital travel passport (districts / countries / monthly streak),
 * badges, "যেতে চাই" saved places. Everything comes from the traveller's own
 * check-ins (place_visits), posts and trips; nothing is made up.
 */
import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Languages, LogIn, LogOut, SlidersHorizontal } from 'lucide-react-native';
import { useState, type ComponentType, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, Share, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DestinationRow } from '@/components/DestinationRow';
import { Photo } from '@/components/home';
import {
  CameraIcon,
  CheckIcon,
  FlameIcon,
  GlobeIcon,
  HillsIcon,
  HistoryIcon,
  IslandIcon,
  MapFoldIcon,
  PencilIcon,
  PinIcon,
  SeaSunIcon,
  ShareIcon,
  TeaIcon,
  UsersIcon,
} from '@/components/icons';
import { Pad, TabScreen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { Avatar, Button3D, Card, SectionHeader, type AvatarId } from '@/components/ui';
import { toBanglaDigits, useLangStore, useT } from '@/i18n';
import { supabase } from '@/lib/supabase';
import { signOut, useSession } from '@/services/auth';
import { photoOf, useDestinations, type Destination } from '@/services/destinations';
import { useMyLocation } from '@/services/location';
import { badges, passportStats, useActivityCounts, useDistricts, useVisits, type Badge, type BadgeKey, type PassportStats } from '@/services/passport';
import { useProfile } from '@/services/profile';
import { useSavedIds } from '@/services/saved';
import { uiFont } from '@/theme/fonts';
import { colors, radius } from '@/theme/tokens';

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

const AVATAR_CHOICES: AvatarId[] = ['av-1', 'av-2', 'av-3', 'av-4', 'av-5', 'av-6', 'av-7', 'av-8', 'av-9'];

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
  const [sheet, setSheet] = useState<null | 'districts' | 'badges' | 'edit'>(null);
  const [allSaved, setAllSaved] = useState(false);

  const items = data?.items ?? [];
  const stats = passportStats(visits, items, districts);
  const list = badges(stats, activity, lang);
  const earned = list.filter((b) => b.earned).length;
  const savedPlaces = items.filter((d) => d.id && saved.data?.has(d.id));

  const since = profile ? new Date(profile.createdAt).getFullYear() : null;
  const home = profile?.homeArea ?? loc.place?.split(',').pop()?.trim() ?? t('ঢাকা');
  const subtitle = since ? (lang === 'bn' ? `${home} · ${toBanglaDigits(String(since))} থেকে ভ্রমণ করছেন` : `${home} · travelling since ${since}`) : home;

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
        {/* Header: avatar, name, home · since, share */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Pressable onPress={() => setSheet('edit')} accessibilityRole="button" accessibilityLabel={t('প্রোফাইল এডিট করুন')}>
            <Avatar id={profile?.avatar ?? 'av-1'} diameter={72} ring={colors.lime} />
            <View
              style={{
                position: 'absolute',
                right: -2,
                bottom: -2,
                width: 26,
                height: 26,
                borderRadius: 13,
                backgroundColor: colors.ink,
                alignItems: 'center',
                justifyContent: 'center',
                borderWidth: 2,
                borderColor: colors.paper,
              }}
            >
              <PencilIcon size={13} color={colors.lime} strokeWidth={2.4} />
            </View>
          </Pressable>
          <View style={{ flex: 1 }}>
            <Txt size={26} weight={700} numberOfLines={1}>
              {profile?.displayName ?? '…'}
            </Txt>
            <Txt size={15.5} color={colors.text2} numberOfLines={1}>
              {subtitle}
            </Txt>
          </View>
          <Pressable
            onPress={share}
            accessibilityRole="button"
            accessibilityLabel={t('শেয়ার করুন')}
            style={({ pressed }) => ({
              width: 48,
              height: 48,
              borderRadius: 24,
              backgroundColor: colors.white,
              borderWidth: 2,
              borderColor: colors.border,
              alignItems: 'center',
              justifyContent: 'center',
              transform: [{ scale: pressed ? 0.94 : 1 }],
            })}
          >
            <ShareIcon size={20} color={colors.ink} strokeWidth={2.1} />
          </Pressable>
        </View>

        <PassportCard stats={stats} onPress={() => setSheet('districts')} />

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
              style={{ padding: 18, borderRadius: 20, borderWidth: 2, borderStyle: 'dashed', borderColor: '#D3D0C6', alignItems: 'center', gap: 4 }}
            >
              <Txt size={16} weight={700}>
                {t('এখনো কিছু সেভ করেননি')}
              </Txt>
              <Txt size={14} color={colors.text2} align="center">
                {t('গন্তব্যের ♡ চাপলে এখানে জমা হবে।')}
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
                      backgroundColor: v?.verified ? colors.limeTint : colors.white,
                      borderWidth: 2,
                      borderColor: v?.verified ? colors.limeDark : colors.border,
                    }}
                  >
                    {v?.verified ? <CheckIcon size={15} color={colors.ink} strokeWidth={3} /> : null}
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
      {sheet === 'edit' && profile ? <EditSheet onClose={() => setSheet(null)} name={profile.displayName} avatar={profile.avatar} /> : null}
    </TabScreen>
  );
}

function PassportCard({ stats, onPress }: { stats: PassportStats; onPress: () => void }) {
  const { t, n } = useT();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={t('ডিজিটাল ট্রাভেল পাসপোর্ট')}>
      {({ pressed }) => (
        <View style={{ paddingBottom: pressed ? 2 : 6, marginTop: pressed ? 4 : 0 }}>
          <View style={{ position: 'absolute', left: 0, right: 0, top: 6, bottom: 0, borderRadius: 30, backgroundColor: '#000' }} />
          <View style={{ backgroundColor: colors.ink, borderRadius: 30, overflow: 'hidden' }}>
            <View style={{ backgroundColor: colors.lime, paddingVertical: 14, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Txt size={17} weight={700}>
                {t('ডিজিটাল ট্রাভেল পাসপোর্ট')}
              </Txt>
              <GlobeIcon size={24} color={colors.ink} strokeWidth={2.1} />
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
          backgroundColor: b.earned ? b.color : '#E9E7E0',
          borderBottomWidth: 6,
          borderBottomColor: b.earned ? 'rgba(0,0,0,0.14)' : 'rgba(0,0,0,0.04)',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon size={32} color={b.earned ? colors.ink : '#A3A6AC'} strokeWidth={2.1} />
      </View>
      <Txt size={14.5} weight={600} align="center" color={b.earned ? colors.ink : colors.text2} numberOfLines={2}>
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
  return (
    <View style={{ gap: 10, marginTop: 6 }}>
      <Txt size={23} weight={700}>
        {t('সেটিংস')}
      </Txt>
      <Row icon={SlidersHorizontal} label={t('ভ্রমণের পছন্দ বদলান')} onPress={() => router.push('/preferences')} />
      <Row icon={Languages} label={lang === 'bn' ? 'Switch to English' : 'বাংলায় দেখুন'} onPress={onLang} />
      {signedIn ? <Row icon={LogOut} label={t('সাইন আউট')} onPress={() => signOut()} danger /> : null}
    </View>
  );
}

function Row({ icon: Icon, label, onPress, danger }: { icon: typeof LogOut; label: string; onPress: () => void; danger?: boolean }) {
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
        backgroundColor: colors.white,
        borderWidth: 2,
        borderBottomWidth: 4,
        borderColor: colors.border,
        transform: [{ scale: pressed ? 0.98 : 1 }],
      })}
    >
      <Icon size={20} color={danger ? colors.red : colors.ink} />
      <Txt size={16} weight={600} color={danger ? colors.red : colors.ink}>
        {label}
      </Txt>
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
        <View style={{ alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: '#D3D0C6' }} />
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
                      backgroundColor: on ? colors.lime : colors.white,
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
              backgroundColor: colors.white,
              borderRadius: 22,
              borderWidth: 2,
              borderColor: colors.border,
              padding: 12,
            }}
          >
            <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: b.earned ? b.color : '#E9E7E0', alignItems: 'center', justifyContent: 'center' }}>
              <Icon size={26} color={b.earned ? colors.ink : '#A3A6AC'} strokeWidth={2.1} />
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

function EditSheet({ onClose, name, avatar }: { onClose: () => void; name: string; avatar: AvatarId }) {
  const { t, lang } = useT();
  const session = useSession();
  const qc = useQueryClient();
  const [value, setValue] = useState(name);
  const [pick, setPick] = useState<AvatarId>(avatar);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  const save = async () => {
    if (!session || !value.trim()) return;
    setBusy(true);
    setErr(false);
    const { error } = await supabase
      .from('profiles')
      .update({ display_name: value.trim().slice(0, 60), avatar_path: pick })
      .eq('id', session.user.id);
    setBusy(false);
    if (error) return setErr(true);
    await qc.invalidateQueries({ queryKey: ['profile'] });
    onClose();
  };
  return (
    <SheetFrame open onClose={onClose} title={t('প্রোফাইল এডিট করুন')}>
      <Txt size={15} weight={700}>
        {t('নাম')}
      </Txt>
      <TextInput
        value={value}
        onChangeText={setValue}
        maxLength={60}
        style={{
          height: 56,
          borderRadius: 18,
          borderWidth: 2,
          borderColor: colors.ink,
          borderBottomWidth: 4,
          backgroundColor: colors.white,
          paddingHorizontal: 16,
          fontSize: 17,
          fontFamily: uiFont(lang, 600),
          color: colors.ink,
        }}
        accessibilityLabel={t('নাম')}
      />
      <Txt size={15} weight={700}>
        {t('ছবি')}
      </Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {AVATAR_CHOICES.map((a) => (
          <Pressable key={a} onPress={() => setPick(a)} accessibilityRole="button" accessibilityState={{ selected: pick === a }}>
            <Avatar id={a} diameter={58} ring={pick === a ? colors.teal : 'transparent'} />
          </Pressable>
        ))}
      </View>
      {err ? (
        <Txt size={14} color={colors.red}>
          {t('কিছু একটা ভুল হয়েছে। আবার চেষ্টা করুন।')}
        </Txt>
      ) : null}
      <Button3D label={busy ? t('সেভ হচ্ছে…') : t('সেভ')} onPress={save} disabled={busy || !value.trim()} />
    </SheetFrame>
  );
}
