/**
 * Trips tab (S16), as in `TERRAVA App v3.dc.html`: title with a "+" button,
 * the Personal / Group segment, personal trips, and for groups the live hub
 * (lime card, announcement, poll, tools) plus joining by invite code.
 */
import { Image } from 'expo-image';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { Mountain } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Pressable, TextInput, View } from 'react-native';

import { GroupHub } from '@/components/GroupHub';
import { PlusIcon, UsersIcon } from '@/components/icons';
import { Reveal } from '@/components/Reveal';
import { Pad, TabScreen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { Button3D, Raised } from '@/components/ui';
import { useT } from '@/i18n';
import { useSession } from '@/services/auth';
import { useGroups, useJoinGroup } from '@/services/groups';
import { usePhotoForSlug } from '@/services/destinations';
import { useMyTrips } from '@/services/trips';
import { dateRange } from '@/utils/dates';
import { labelFont } from '@/theme/fonts';
import { colors, themed } from '@/theme/tokens';

type Seg = 'personal' | 'group';

function Segment({ value, onChange }: { value: Seg; onChange: (s: Seg) => void }) {
  const { t } = useT();
  const item = (k: Seg, label: string) => {
    const on = value === k;
    return (
      <Pressable
        key={k}
        onPress={() => onChange(k)}
        accessibilityRole="tab"
        accessibilityState={{ selected: on }}
        style={{ flex: 1, height: 46, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.surface : 'transparent', borderBottomWidth: on ? 3 : 0, borderBottomColor: themed('#D3D0C6', '#2C4740') }}
      >
        <Txt size={17} weight={600}>
          {label}
        </Txt>
      </Pressable>
    );
  };
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', gap: 6, backgroundColor: themed('#E9E7E0', '#1C352E'), borderRadius: 20, padding: 5 }}>
      {item('personal', t('ব্যক্তিগত'))}
      {item('group', t('গ্রুপ'))}
    </View>
  );
}

function SignInCard({ text }: { text: string }) {
  const { t } = useT();
  return (
    <View style={{ backgroundColor: colors.surface, borderWidth: 2, borderBottomWidth: 5, borderColor: colors.border, borderRadius: 24, padding: 18, gap: 12 }}>
      <Txt size={19} weight={700}>
        {t('আপনার ট্রিপ এখানে থাকবে')}
      </Txt>
      <Txt size={15} color={colors.text2}>
        {text}
      </Txt>
      <Button3D label={t('সাইন ইন করুন')} tone="ink" height={54} fontSize={17} onPress={() => router.push('/sign-in')} />
    </View>
  );
}

function JoinCard({ onJoined }: { onJoined: (id: string) => void }) {
  const { t } = useT();
  const join = useJoinGroup();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const valid = /^[A-Z]{3}[0-9]{4}$/.test(code);

  async function submit() {
    setError(null);
    try {
      onJoined(await join.mutateAsync(code));
      setCode('');
    } catch (e) {
      setError((e as Error).message === 'not_found' ? t('এই কোডে কোনো গ্রুপ পাওয়া যায়নি') : t('যোগ দেওয়া গেল না। আবার চেষ্টা করুন।'));
    }
  }

  return (
    <View style={{ backgroundColor: colors.surface, borderWidth: 2, borderBottomWidth: 5, borderColor: colors.border, borderRadius: 24, padding: 16, gap: 10 }}>
      <Txt size={17} weight={700}>
        {t('কোড দিয়ে গ্রুপে যোগ দিন')}
      </Txt>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
        <TextInput
          value={code}
          onChangeText={(v) => setCode(v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7))}
          placeholder="SJK4821"
          placeholderTextColor={colors.text5}
          autoCapitalize="characters"
          autoCorrect={false}
          onSubmitEditing={valid ? submit : undefined}
          style={{ flex: 1, minWidth: 0, height: 52, borderRadius: 16, borderWidth: 2, borderColor: valid ? colors.outline : colors.border, paddingHorizontal: 14, fontSize: 19, letterSpacing: 2, fontFamily: labelFont(700), color: colors.text, backgroundColor: colors.paper }}
        />
        <Button3D
          label={t('যোগ দিন')}
          tone="teal"
          height={52}
          depth={5}
          radius={16}
          fontSize={16}
          style={{ width: 112 }}
          disabled={!valid || join.isPending}
          busy={join.isPending ? <ActivityIndicator color={colors.limeBright} /> : undefined}
          onPress={submit}
        />
      </View>
      {error ? (
        <Txt size={14.5} weight={600} color={colors.red}>
          {error}
        </Txt>
      ) : (
        <Txt size={14} color={colors.text3}>
          {t('লিডারের কাছ থেকে ৭ অক্ষরের কোড বা লিংক নিন।')}
        </Txt>
      )}
    </View>
  );
}

function GroupsPane() {
  const { t } = useT();
  const session = useSession();
  const groups = useGroups();
  const [picked, setPicked] = useState<string | null>(null);

  if (!session) return <SignInCard text={t('সাইন ইন করলে দলের সাথে ট্রিপ প্ল্যান, চ্যাট আর লাইভ লোকেশন শেয়ার করা যাবে।')} />;
  if (groups.isLoading) return <ActivityIndicator color={colors.teal} style={{ marginTop: 24 }} />;
  if (groups.error)
    return (
      <Txt size={15} color={colors.red}>
        {t('কিছু একটা ভুল হয়েছে। আবার চেষ্টা করুন।')}
      </Txt>
    );

  const list = groups.data ?? [];
  const current = list.find((g) => g.id === picked) ?? list[0];

  if (!current)
    return (
      <View style={{ gap: 12 }}>
        <Raised face={colors.lime} base={colors.limeDark} depth={6} radius={26} faceStyle={{ padding: 18, gap: 8 }}>
          <View style={{ width: 52, height: 52, borderRadius: 18, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}>
            <UsersIcon size={26} color={colors.lime} />
          </View>
          <Txt color={colors.ink} size={23} weight={700}>
            {t('দল নিয়ে বের হচ্ছেন?')}
          </Txt>
          <Txt color={colors.ink} size={15.5}>{t('গ্রুপ বানান, লিংক শেয়ার করুন। ঘোষণা, ভোট, লাইভ ম্যাপ, হাজিরা আর খরচের হিসাব এক জায়গায়।')}</Txt>
        </Raised>
        <Button3D label={t('গ্রুপ তৈরি করুন')} icon={UsersIcon} onPress={() => router.push('/group/new' as Href)} />
        <JoinCard onJoined={setPicked} />
      </View>
    );

  return (
    <View style={{ gap: 12 }}>
      {list.length > 1 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {list.map((g) => {
            const on = g.id === current.id;
            return (
              <Pressable
                key={g.id}
                onPress={() => setPicked(g.id)}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                style={{ height: 40, paddingHorizontal: 14, borderRadius: 20, justifyContent: 'center', backgroundColor: on ? colors.ink : colors.surface, borderWidth: 2, borderColor: on ? colors.ink : colors.border, maxWidth: 220 }}
              >
                <Txt size={14.5} weight={700} color={on ? colors.lime : colors.text} numberOfLines={1}>
                  {g.title}
                </Txt>
              </Pressable>
            );
          })}
        </View>
      ) : null}
      <GroupHub key={current.id} g={current} />
      <View style={{ height: 6 }} />
      <JoinCard onJoined={setPicked} />
      <Txt size={13.5} color={colors.text3} align="center">
        {t('গ্রুপের ডেটা শুধু সদস্যরাই দেখতে পান।')}
      </Txt>
    </View>
  );
}

function PersonalPane() {
  const { t, lang } = useT();
  const session = useSession();
  const trips = useMyTrips();
  const list = (trips.data ?? []).filter((tr) => !tr.is_group);
  const photoFor = usePhotoForSlug();

  if (!session) return <SignInCard text={t('সাইন ইন করলে ট্রিপ সেভ হবে, বন্ধুদের সাথে শেয়ার করা যাবে।')} />;
  if (trips.isLoading) return <ActivityIndicator color={colors.teal} style={{ marginTop: 24 }} />;
  if (trips.error)
    return (
      <Txt size={15} color={colors.red}>
        {t('কিছু একটা ভুল হয়েছে। আবার চেষ্টা করুন।')}
      </Txt>
    );
  if (!list.length)
    return (
      <View style={{ gap: 12 }}>
        <View style={{ backgroundColor: colors.surface, borderWidth: 2, borderBottomWidth: 5, borderColor: colors.border, borderRadius: 24, padding: 18, gap: 8 }}>
          <Txt size={19} weight={700}>
            {t('এখনো কোনো ট্রিপ নেই')}
          </Txt>
          <Txt size={15} color={colors.text2}>
            {t('গন্তব্য বেছে নিন, তারিখ দিন, দিনভিত্তিক প্ল্যান তৈরি হবে।')}
          </Txt>
        </View>
        <Button3D label={t('নতুন ট্রিপ')} icon={PlusIcon} onPress={() => router.push('/plan/new')} />
      </View>
    );

  return (
    <View style={{ gap: 12 }}>
      {list.map((trip, i) => {
        const img = photoFor(trip.destination?.slug);
        return (
          <Reveal key={trip.id} delay={Math.min(i, 4) * 60}>
            <Pressable
              onPress={() => router.push({ pathname: '/trip/[id]', params: { id: trip.id } })}
              accessibilityRole="button"
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 14,
                padding: 12,
                backgroundColor: colors.surface,
                borderRadius: 24,
                borderWidth: 2,
                borderBottomWidth: 5,
                borderColor: colors.border,
                transform: [{ scale: pressed ? 0.98 : 1 }],
              })}
            >
              <View style={{ width: 76, height: 76, borderRadius: 18, overflow: 'hidden', backgroundColor: colors.limeTint, alignItems: 'center', justifyContent: 'center' }}>
                {img ? <Image source={img} style={{ width: '100%', height: '100%' }} contentFit="cover" /> : <Mountain size={28} color={colors.limeDark} />}
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Txt size={18} weight={700} numberOfLines={1}>
                  {trip.title}
                </Txt>
                <Txt size={14.5} color={colors.text2}>
                  {dateRange(trip.start_date, trip.end_date, lang)}
                </Txt>
                {trip.plan_source !== 'manual' ? (
                  <Txt size={13} weight={600} color={colors.limeDark}>
                    {t(trip.plan_source === 'ai' ? 'AI প্ল্যান' : 'প্রাথমিক খসড়া')}
                  </Txt>
                ) : null}
              </View>
            </Pressable>
          </Reveal>
        );
      })}
    </View>
  );
}

export default function Trips() {
  const { t } = useT();
  const params = useLocalSearchParams<{ seg?: string }>();
  const [seg, setSeg] = useState<Seg>(params.seg === 'group' ? 'group' : 'personal');
  const [seenParam, setSeenParam] = useState(params.seg);
  if (params.seg !== seenParam) {
    setSeenParam(params.seg);
    if (params.seg === 'group' || params.seg === 'personal') setSeg(params.seg);
  }

  return (
    <TabScreen>
      <Pad gap={12}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Txt size={32} weight={700}>
            {t('ট্রিপ')}
          </Txt>
          <Raised
            face={colors.ink}
            base="#000000"
            depth={4}
            radius={24}
            label={seg === 'group' ? t('গ্রুপ তৈরি করুন') : t('নতুন ট্রিপ')}
            onPress={() => router.push(seg === 'group' ? ('/group/new' as Href) : '/plan/new')}
            faceStyle={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
          >
            <PlusIcon size={24} color={colors.lime} strokeWidth={2.4} />
          </Raised>
        </View>
        <Segment value={seg} onChange={setSeg} />
        {seg === 'group' ? <GroupsPane /> : <PersonalPane />}
      </Pad>
    </TabScreen>
  );
}
