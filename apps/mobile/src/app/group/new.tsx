/**
 * S15 Create a group trip, as in `TERRAVA App v3.dc.html`: name, destination,
 * dates, the leader, then a QR code and terrava.app/j/CODE link members use to join.
 * The trip is created server-side by `create_group_trip`, which also issues the code.
 */
import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, Share, TextInput, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { longDate } from '@/components/home';
import { DateStrip, DestinationSheet, FieldCard, PageHeader } from '@/components/group';
import { CheckIcon, ChevronDownIcon, CopyIcon, FlagIcon, PinIcon, PlusIcon, ShareIcon, UsersIcon } from '@/components/icons';
import { Txt } from '@/components/Txt';
import { Avatar, Button3D, Raised } from '@/components/ui';
import { useT } from '@/i18n';
import { useSession } from '@/services/auth';
import { isInSeason, useDestinations } from '@/services/destinations';
import { inviteLink, useCreateGroup } from '@/services/groups';
import { useProfile } from '@/services/profile';
import { addDays, toIsoDate } from '@/services/starterPlan';
import { uiFont } from '@/theme/fonts';
import { colors } from '@/theme/tokens';

export default function NewGroup() {
  const { t, lang } = useT();
  const insets = useSafeAreaInsets();
  const session = useSession();
  const profile = useProfile();
  const params = useLocalSearchParams<{ slug?: string }>();
  const { data: dests } = useDestinations();
  const create = useCreateGroup();

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState<string | null>(params.slug ?? null);
  const [start, setStart] = useState(() => addDays(toIsoDate(new Date()), 7));
  const [end, setEnd] = useState(() => addDays(toIsoDate(new Date()), 9));
  const [open, setOpen] = useState<'start' | 'end' | null>(null);
  const [sheet, setSheet] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const items = dests?.items ?? [];
  const dest = items.find((d) => d.slug === slug) ?? items.find((d) => isInSeason(d)) ?? items[0];
  const made = create.data;
  const link = made ? inviteLink(made.code) : null;

  async function submit() {
    setError(null);
    if (!session) return router.push('/sign-in');
    if (title.trim().length < 2) return setError(t('ট্যুরের একটা নাম দিন'));
    if (!dest?.id) return setError(t('গন্তব্য বেছে নিন'));
    try {
      await create.mutateAsync({ title: title.trim(), destinationSlug: dest.slug, start, end });
    } catch {
      setError(t('কিছু একটা ভুল হয়েছে। আবার চেষ্টা করুন।'));
    }
  }

  async function copy() {
    if (!link) return;
    await Clipboard.setStringAsync(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  function share() {
    if (!link || !made) return;
    void Share.share({
      message: `${t('TERRAVA-তে আমাদের গ্রুপ ট্রিপে যোগ দিন')}: ${title.trim()}\n${link}\n${t('কোড')}: ${made.code}`,
    });
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <PageHeader title={t('গ্রুপ ট্রিপ তৈরি')} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 150, gap: 10 }} keyboardShouldPersistTaps="handled">
          <View style={{ gap: 2, marginBottom: 4 }}>
            <Txt size={30} weight={700}>
              {t('দল নিয়ে বের হচ্ছেন?')}
            </Txt>
            <Txt size={16.5} color={colors.text2}>
              {t('সবাইকে এক জায়গায় আনুন, একসাথে প্ল্যান করুন।')}
            </Txt>
          </View>

          <FieldCard icon={FlagIcon} label={t('ট্যুরের নাম')}>
            <TextInput
              value={title}
              onChangeText={setTitle}
              editable={!made}
              maxLength={120}
              placeholder={t('যেমন: CSE ২০২২ ব্যাচ ট্যুর')}
              placeholderTextColor={colors.text5}
              style={{ fontSize: 18, fontFamily: uiFont(lang, 700), color: colors.text, paddingVertical: 2 }}
            />
          </FieldCard>

          <FieldCard
            icon={PinIcon}
            label={t('গন্তব্য')}
            onPress={made ? undefined : () => setSheet(true)}
            trailing={made ? null : <ChevronDownIcon size={22} color={colors.text3} />}
          >
            <Txt size={18} weight={700} numberOfLines={1}>
              {dest ? dest.name[lang] : '…'}
            </Txt>
            {dest && !slug && !made ? (
              <Txt size={13} color={colors.teal} weight={600}>
                {t('সাজেশন · বদলাতে চাপুন')}
              </Txt>
            ) : null}
          </FieldCard>

          <View style={{ flexDirection: 'row', gap: 10 }}>
            <FieldCard label={t('যাত্রা')} onPress={made ? undefined : () => setOpen(open === 'start' ? null : 'start')} style={{ flex: 1, borderColor: open === 'start' ? colors.outline : colors.border }}>
              <Txt size={18} weight={700} numberOfLines={1}>
                {longDate(start, lang)}
              </Txt>
            </FieldCard>
            <FieldCard label={t('ফেরা')} onPress={made ? undefined : () => setOpen(open === 'end' ? null : 'end')} style={{ flex: 1, borderColor: open === 'end' ? colors.outline : colors.border }}>
              <Txt size={18} weight={700} numberOfLines={1}>
                {longDate(end, lang)}
              </Txt>
            </FieldCard>
          </View>
          {open === 'start' ? (
            <DateStrip
              value={start}
              onChange={(d) => {
                setStart(d);
                if (end < d) setEnd(addDays(d, 2));
                setOpen('end');
              }}
            />
          ) : open === 'end' ? (
            <DateStrip
              value={end}
              from={start}
              days={30}
              onChange={(d) => {
                setEnd(d);
                setOpen(null);
              }}
            />
          ) : null}

          <View style={{ backgroundColor: colors.surface, borderWidth: 2, borderBottomWidth: 5, borderColor: colors.border, borderRadius: 24, paddingVertical: 12, paddingHorizontal: 16, gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Avatar id={profile.data?.avatar ?? 'av-1'} diameter={40} ring={colors.white} />
              <View style={{ flex: 1 }}>
                <Txt size={17} weight={700} numberOfLines={1}>
                  {profile.data?.displayName ?? t('আপনি')} ({t('আপনি')})
                </Txt>
                <Txt size={14.5} color={colors.text2}>
                  {t('ট্যুর লিডার')}
                </Txt>
              </View>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 40, height: 40, borderRadius: 20, borderWidth: 2, borderStyle: 'dashed', borderColor: colors.text5, alignItems: 'center', justifyContent: 'center' }}>
                <PlusIcon size={18} color={colors.text3} />
              </View>
              <View style={{ flex: 1 }}>
                <Txt size={17} weight={700} color={colors.text2}>
                  {t('সহকারী লিডার')}
                </Txt>
                <Txt size={14.5} color={colors.text3}>
                  {t('সদস্যরা যোগ দিলে হাব থেকে বেছে নিন')}
                </Txt>
              </View>
            </View>
          </View>

          {/* Invite: QR + link. Before creation it shows what members will get. */}
          <Raised face={colors.ink} base="#000000" depth={6} radius={26} faceStyle={{ padding: 14, flexDirection: 'row', gap: 14, alignItems: 'center' }}>
            <View style={{ width: 104, height: 104, borderRadius: 18, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
              {link ? (
                <QRCode value={link} size={88} color={colors.text} backgroundColor={colors.surface} />
              ) : (
                <View style={{ width: 88, height: 88, borderRadius: 10, borderWidth: 2, borderStyle: 'dashed', borderColor: colors.text5, alignItems: 'center', justifyContent: 'center' }}>
                  <Txt size={12} color={colors.text3} align="center">
                    QR
                  </Txt>
                </View>
              )}
            </View>
            <View style={{ flex: 1, gap: 8, minWidth: 0 }}>
              <Txt size={17} weight={700} color={colors.white}>
                {t('QR স্ক্যান বা লিংকে যুক্ত হোন')}
              </Txt>
              <Txt font="label" size={14} weight={600} color={colors.lime} numberOfLines={1}>
                {link ? link.replace('https://', '') : t('তৈরি করলে লিংক পাবেন')}
              </Txt>
              {made ? (
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                  <Raised face="#26282C" base="#000000" depth={3} radius={21} onPress={copy} label={t('লিংক কপি করুন')} faceStyle={{ width: 42, height: 42, alignItems: 'center', justifyContent: 'center' }}>
                    {copied ? <CheckIcon size={20} color={colors.lime} strokeWidth={2.6} /> : <CopyIcon size={20} color={colors.white} />}
                  </Raised>
                  <Raised face={colors.lime} base={colors.limeDark} depth={3} radius={21} onPress={share} label={t('শেয়ার করুন')} faceStyle={{ width: 42, height: 42, alignItems: 'center', justifyContent: 'center' }}>
                    <ShareIcon size={20} color={colors.ink} />
                  </Raised>
                  <Txt font="label" size={15} weight={700} color={colors.white}>
                    {made.code}
                  </Txt>
                </View>
              ) : null}
            </View>
          </Raised>

          {error ? (
            <Txt size={15} weight={600} color={colors.red}>
              {error}
            </Txt>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>

      <View style={{ position: 'absolute', left: 20, right: 20, bottom: insets.bottom + 18 }}>
        {made ? (
          <Button3D
            label={t('গ্রুপে যান')}
            icon={CheckIcon}
            onPress={() => router.replace({ pathname: '/group/[id]', params: { id: made.id } } as unknown as Href)}
          />
        ) : (
          <Button3D
            label={session ? t('গ্রুপ তৈরি করুন') : t('সাইন ইন করুন')}
            icon={UsersIcon}
            onPress={submit}
            disabled={create.isPending}
            busy={create.isPending ? <ActivityIndicator color={colors.limeBright} /> : undefined}
          />
        )}
      </View>

      <DestinationSheet
        visible={sheet}
        items={items.filter((d) => d.id)}
        value={dest?.slug}
        onClose={() => setSheet(false)}
        onPick={(s) => {
          setSlug(s);
          setSheet(false);
        }}
      />
    </View>
  );
}
