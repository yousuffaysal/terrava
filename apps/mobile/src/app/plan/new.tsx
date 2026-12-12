/**
 * S07 Trip planner. Where · When · Who · From · Budget (optional) · wish.
 * Produces a starter draft (services/starterPlan) until the AI planner is
 * connected; saved atomically via create_planned_trip.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { Calendar, ChevronLeft, MapPin, Minus, Navigation, Plus, Route, Users, Wallet, type LucideIcon } from 'lucide-react-native';
import { useMemo, useState, type ReactNode } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Switch, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Txt } from '@/components/Txt';
import { IconButton } from '@/components/ui';
import { toBanglaDigits, toLatinDigits, useT } from '@/i18n';
import { useSession } from '@/services/auth';
import { isInSeason, useDestinations } from '@/services/destinations';
import { useMyLocation } from '@/services/location';
import { useProfile } from '@/services/profile';
import { addDays, buildPackingList, buildStarterPlan, toIsoDate } from '@/services/starterPlan';
import { requestAiPlan, useCreatePlannedTrip } from '@/services/trips';
import { shortDate } from '@/utils/dates';
import { usePrefs } from '@/store/prefs';
import { uiFont } from '@/theme/fonts';
import { colors, radius, space } from '@/theme/tokens';

const COMPANION_OPTIONS = [
  { key: 'solo', label: 'একা' },
  { key: 'friends', label: 'বন্ধুরা' },
  { key: 'family', label: 'পরিবার' },
  { key: 'group', label: 'গ্রুপ' },
] as const;

type Open = 'where' | 'when' | 'who' | null;

export default function NewTrip() {
  const { t, lang } = useT();
  const insets = useSafeAreaInsets();
  const session = useSession();
  const params = useLocalSearchParams<{ slug?: string }>();
  const { data } = useDestinations();
  const prefCompanions = usePrefs((s) => s.companions);
  const create = useCreatePlannedTrip();

  const [slug, setSlug] = useState<string | null>(params.slug ?? null);
  const [start, setStart] = useState(() => addDays(toIsoDate(new Date()), 7));
  const [days, setDays] = useState(3);
  const [people, setPeople] = useState(prefCompanions === 'solo' ? 1 : 4);
  const [companions, setCompanions] = useState<string>(prefCompanions ?? 'friends');
  const loc = useMyLocation();
  const home = useProfile().data?.homeArea;
  // Start from where the traveller really is (or their saved home), never a made-up area.
  const [origin, setOrigin] = useState(() => (loc.status === 'granted' && loc.place) || home || '');
  const fromWhere = () => origin.trim() || (loc.status === 'granted' && loc.place) || home || (lang === 'bn' ? 'ঢাকা' : 'Dhaka');
  const [budgetOn, setBudgetOn] = useState(false);
  const [budget, setBudget] = useState('');
  const [working, setWorking] = useState(false);
  const [wishes, setWishes] = useState('');
  const [open, setOpen] = useState<Open>(null);
  const [error, setError] = useState<string | null>(null);

  // No place chosen yet (or an unknown slug): suggest one that is in season and matches the traveller's interests.
  const interests = usePrefs((s) => s.interests) as string[];
  const all = data?.items ?? [];
  const suggested = all.find((d) => isInSeason(d) && d.categories.some((c) => interests.includes(c))) ?? all.find((d) => isInSeason(d)) ?? all[0];
  const destination = all.find((d) => d.slug === slug) ?? suggested;
  const end = addDays(start, days - 1);
  const fmt = (iso: string) => shortDate(iso, lang);
  const num = (v: number) => (lang === 'bn' ? toBanglaDigits(String(v)) : String(v));
  const dateOptions = useMemo(() => Array.from({ length: 45 }, (_, k) => addDays(toIsoDate(new Date()), k + 1)), []);

  async function submit() {
    setError(null);
    if (!session) return router.push('/sign-in');
    if (!destination?.id) return setError('গন্তব্যের তথ্য লোড হয়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।');
    const budgetNum = budgetOn ? Number(budget.replace(/[^\d]/g, '')) : undefined;
    if (budgetOn && (!budgetNum || budgetNum <= 0)) return setError('বাজেট সংখ্যায় লিখুন অথবা বন্ধ করুন');

    setWorking(true);
    const ai = await requestAiPlan({
      slug: destination.slug,
      start_date: start,
      days,
      people,
      companions,
      origin: fromWhere(),
      budget_bdt: budgetNum,
      wishes: wishes.trim() || undefined,
      lang,
    });
    // AI unavailable or over the daily limit: save the rules-based draft instead, labelled as such.
    const fromAi = 'items' in ai;
    const items = fromAi ? ai.items : buildStarterPlan({ destination, startDate: start, days, origin: fromWhere(), lang, wishes });
    const packing = fromAi && ai.packing.length ? ai.packing : buildPackingList(destination, lang);
    try {
      const id = await create.mutateAsync({
        trip: {
          title: lang === 'bn' ? `${destination.name.bn}, ${num(days)} দিন` : `${destination.name.en}, ${days} ${days === 1 ? 'day' : 'days'}`,
          start_date: start,
          end_date: end,
          destination_id: destination.id,
          party_size: people,
          companions,
          origin: fromWhere(),
          budget_bdt: budgetNum,
          wishes: wishes.trim() || undefined,
          plan_source: fromAi ? 'ai' : 'draft',
        },
        items,
        packing,
      });
      router.replace({ pathname: '/trip/[id]', params: { id } });
    } catch {
      setError('কিছু একটা ভুল হয়েছে। আবার চেষ্টা করুন।');
    } finally {
      setWorking(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.paper }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: space.screenX, paddingBottom: 140, gap: 14 }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <IconButton icon={ChevronLeft} label={t('ফিরে যান')} onPress={() => router.back()} />
          <Txt size={20} weight={700} align="center" style={{ flex: 1, marginRight: 48 }}>
            {t('নতুন ট্রিপ')}
          </Txt>
        </View>
        <View style={{ gap: 4, marginVertical: 8 }}>
          <Txt size={32} weight={800}>
            {t('চলুন ট্রিপ সাজাই')}
          </Txt>
          <Txt size={16} color={colors.text2}>
            {t('কয়েকটা তথ্য দিন, বাকিটা আমরা সাজিয়ে দেব।')}
          </Txt>
        </View>

        <Field icon={MapPin} label={t('কোথায়')} value={destination ? (slug ? destination.name[lang] : `${destination.name[lang]} · ${t('সাজেশন')}`) : '…'} onPress={() => setOpen(open === 'where' ? null : 'where')} open={open === 'where'}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {(data?.items ?? []).map((d) => (
              <Choice key={d.slug} label={d.name[lang]} on={d.slug === destination?.slug} onPress={() => {
                  setSlug(d.slug);
                  setOpen(null);
                }} />
            ))}
          </View>
        </Field>

        <Field
          icon={Calendar}
          label={t('কখন')}
          value={days === 1 ? fmt(start) : `${fmt(start)}–${fmt(end)} · ${num(days)} ${lang === 'bn' ? 'দিন' : 'days'}`}
          onPress={() => setOpen(open === 'when' ? null : 'when')}
          open={open === 'when'}
        >
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {dateOptions.map((d) => (
              <Choice key={d} label={fmt(d)} on={d === start} onPress={() => setStart(d)} />
            ))}
          </ScrollView>
          <Stepper label={t('কত দিন')} value={days} min={1} max={10} onChange={setDays} format={num} />
        </Field>

        <Field
          icon={Users}
          label={t('কে কে যাচ্ছেন')}
          value={`${num(people)} ${lang === 'bn' ? 'জন' : people === 1 ? 'person' : 'people'} · ${t(COMPANION_OPTIONS.find((c) => c.key === companions)?.label ?? '')}`}
          onPress={() => setOpen(open === 'who' ? null : 'who')}
          open={open === 'who'}
        >
          <Stepper label={t('জন')} value={people} min={1} max={200} onChange={setPeople} format={num} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {COMPANION_OPTIONS.map((c) => (
              <Choice key={c.key} label={t(c.label)} on={companions === c.key} onPress={() => setCompanions(c.key)} />
            ))}
          </View>
        </Field>

        <Row icon={Navigation}>
          <Txt size={13} color={colors.text3}>
            {t('কোথা থেকে')}
          </Txt>
          <TextInput
            value={origin}
            onChangeText={setOrigin}
            placeholder={t('যেমন: উত্তরা, ঢাকা')}
            placeholderTextColor={colors.text4}
            maxLength={120}
            style={{ fontSize: 18, fontFamily: uiFont(lang, 700), color: colors.text, padding: 0 }}
            accessibilityLabel={t('কোথা থেকে')}
          />
        </Row>

        <Row icon={Wallet}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Txt size={17} weight={800}>
                {t('বাজেট')}
              </Txt>
              <Txt size={13} color={colors.text3}>
                {t('ঐচ্ছিক, না দিলেও প্ল্যান হবে')}
              </Txt>
            </View>
            <Switch
              value={budgetOn}
              onValueChange={setBudgetOn}
              trackColor={{ true: colors.teal, false: colors.border }}
              thumbColor={colors.white}
              accessibilityLabel={t('বাজেট')}
            />
          </View>
          {budgetOn ? (
            <TextInput
              value={budget}
              onChangeText={(v) => setBudget(toLatinDigits(v).replace(/\D/g, ''))}
              placeholder={t('জনপ্রতি ৳ (যেমন 8000)')}
              placeholderTextColor={colors.text4}
              keyboardType="number-pad"
              maxLength={7}
              style={{ marginTop: 10, height: 48, borderRadius: 14, backgroundColor: colors.paper, paddingHorizontal: 14, fontSize: 17, fontFamily: uiFont(lang, 600), color: colors.text }}
            />
          ) : null}
        </Row>

        <View style={{ borderRadius: radius.lg, borderWidth: 2, borderStyle: 'dashed', borderColor: colors.borderStrong, padding: 16 }}>
          <TextInput
            value={wishes}
            onChangeText={setWishes}
            placeholder={t('বিশেষ কিছু চান? এখানে লিখুন')}
            placeholderTextColor={colors.text3}
            multiline
            maxLength={500}
            style={{ minHeight: 70, fontSize: 17, fontFamily: uiFont(lang, 500), color: colors.text, textAlignVertical: 'top' }}
            accessibilityLabel={t('বিশেষ কিছু চান? এখানে লিখুন')}
          />
        </View>

        {error ? (
          <Txt size={14} weight={600} color={colors.red}>
            {t(error)}
          </Txt>
        ) : null}
      </ScrollView>

      <View style={{ position: 'absolute', left: space.screenX, right: space.screenX, bottom: insets.bottom + 14 }}>
        <Pressable
          onPress={submit}
          disabled={working || create.isPending}
          accessibilityRole="button"
          style={({ pressed }) => ({
            height: 64,
            borderRadius: 24,
            backgroundColor: colors.teal,
            borderBottomWidth: 5,
            borderBottomColor: colors.deepGreen,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            transform: [{ scale: pressed ? 0.98 : 1 }],
          })}
        >
          {working || create.isPending ? (
            <>
              <ActivityIndicator color={colors.lime} />
              <Txt size={17} weight={700} color={colors.limeBright}>
                {t('AI প্ল্যান সাজাচ্ছে…')}
              </Txt>
            </>
          ) : (
            <>
              <Route size={22} color={colors.limeBright} />
              <Txt size={19} weight={800} color={colors.limeBright}>
                {t(session ? 'প্ল্যান তৈরি করুন' : 'সাইন ইন করে প্ল্যান করুন')}
              </Txt>
            </>
          )}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

function Row({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 2, borderBottomWidth: 6, borderColor: colors.border, padding: 14 }}>
      <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={22} color={colors.text} />
      </View>
      <View style={{ flex: 1 }}>{children}</View>
    </View>
  );
}

function Field({ icon, label, value, onPress, open, children }: { icon: LucideIcon; label: string; value: string; onPress: () => void; open: boolean; children: ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ expanded: open }}>
        <Row icon={icon}>
          <Txt size={13} color={colors.text3}>
            {label}
          </Txt>
          <Txt size={18} weight={800} numberOfLines={1}>
            {value}
          </Txt>
        </Row>
      </Pressable>
      {open ? <View style={{ gap: 12, paddingHorizontal: 4 }}>{children}</View> : null}
    </View>
  );
}

function Choice({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected: on }}
      style={{ minHeight: 44, paddingHorizontal: 14, justifyContent: 'center', borderRadius: radius.pill, backgroundColor: on ? colors.ink : colors.surface, borderWidth: 2, borderColor: on ? colors.ink : colors.border }}
    >
      <Txt size={14} weight={700} color={on ? colors.lime : colors.text}>
        {label}
      </Txt>
    </Pressable>
  );
}

function Stepper({ label, value, min, max, onChange, format }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void; format: (v: number) => string }) {
  const btn = (Icon: LucideIcon, next: number, a11y: string) => (
    <Pressable
      onPress={() => onChange(Math.min(max, Math.max(min, next)))}
      disabled={next < min || next > max}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', opacity: next < min || next > max ? 0.4 : 1 }}
    >
      <Icon size={18} color={colors.text} />
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Txt size={15} weight={600} style={{ flex: 1 }}>
        {label}
      </Txt>
      {btn(Minus, value - 1, '−')}
      <Txt font="label" size={20} weight={800} style={{ minWidth: 36, textAlign: 'center' }}>
        {format(value)}
      </Txt>
      {btn(Plus, value + 1, '+')}
    </View>
  );
}
