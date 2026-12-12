// i18n-check: bilingual-inline
/**
 * S09 Safety: live status for where you are (or any place you pick).
 * Six topics computed from real feeds (Open-Meteo weather + air, NASA EONET,
 * GDACS, USGS), each with its value and level, then the full live card,
 * location alerts, SOS and Bangladesh emergency numbers.
 * Open with `/safety?slug=<destination>` to check a specific place.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import {
  Activity,
  Bell,
  ChevronDown,
  ChevronRight,
  Leaf,
  LocateFixed,
  MapPin,
  Phone,
  PhoneCall,
  Search,
  ShieldAlert,
  ShieldCheck,
  Siren,
  Sun,
  TriangleAlert,
  Waves,
  Wind,
  X,
  type LucideIcon,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Linking, Modal, Pressable, RefreshControl, ScrollView, Switch, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HazardList, LEVEL_TONE, LiveConditions } from '@/components/LiveConditions';
import { NewsDigest } from '@/components/news';
import { Pad, TabScreen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { Card } from '@/components/ui';
import { formatNumber, timeAgo, useT, type Lang } from '@/i18n';
import { useDestinations, type Destination } from '@/services/destinations';
import { assessSafety, overallLevel, useNearbyHazards, type Topic, type TopicKey, type TopicLevel } from '@/services/hazards';
import { refreshLocation, useMyLocation } from '@/services/location';
import { searchDestinations } from '@/services/search';
import { useAirQuality, useLiveWeather } from '@/services/weather';
import { uiFont } from '@/theme/fonts';
import { colors, radius, space, themed } from '@/theme/tokens';

const L = (lang: Lang, bn: string, en: string) => (lang === 'bn' ? bn : en);

const TOPIC_ICON: Record<TopicKey, LucideIcon> = {
  weather: Sun,
  wind: Wind,
  rain: Waves,
  air: Leaf,
  quake: Activity,
  alerts: TriangleAlert,
};

/** Bangladesh national helplines (all toll-free). */
const HELPLINES = [
  { number: '999', bn: 'জাতীয় জরুরি সেবা (পুলিশ, ফায়ার, অ্যাম্বুলেন্স)', en: 'National emergency (police, fire, ambulance)' },
  { number: '1090', bn: 'দুর্যোগের আগাম সতর্কবার্তা', en: 'Disaster early warning' },
  { number: '16263', bn: 'স্বাস্থ্য বাতায়ন (ডাক্তারের পরামর্শ)', en: 'Health helpline (talk to a doctor)' },
  { number: '109', bn: 'নারী ও শিশু নির্যাতন প্রতিরোধ', en: 'Violence against women & children' },
  { number: '333', bn: 'জাতীয় তথ্য বাতায়ন', en: 'National information service' },
];

const ALERTS_KEY = 'terrava-location-alerts';

export default function Safety() {
  const { lang } = useT();
  const insets = useSafeAreaInsets();
  const loc = useMyLocation();
  const params = useLocalSearchParams<{ slug?: string }>();
  const all = useDestinations().data?.items ?? [];
  // Which place to check: a slug passed in the link wins until the user picks another.
  const [choice, setChoice] = useState<{ slug: string | null; forParam: string | undefined } | null>(null);
  const picked = choice && choice.forParam === params.slug ? choice.slug : (params.slug ?? choice?.slug ?? null);
  const setPicked = (slug: string | null) => setChoice({ slug, forParam: params.slug });
  const [picker, setPicker] = useState(false);
  const [open, setOpen] = useState<TopicKey | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const qc = useQueryClient();
  const [numbers, setNumbers] = useState(false);
  const [alerts, setAlerts] = useState(true);

  useEffect(() => {
    AsyncStorage.getItem(ALERTS_KEY).then((v) => v != null && setAlerts(v === '1'));
  }, []);
  const toggleAlerts = (v: boolean) => {
    setAlerts(v);
    void AsyncStorage.setItem(ALERTS_KEY, v ? '1' : '0');
  };

  const dest = picked ? all.find((d) => d.slug === picked) : undefined;
  const here = dest ? { lat: dest.lat, lng: dest.lng } : loc.coords;
  const placeName = dest
    ? dest.name[lang]
    : (loc.place ??
      (loc.status === 'granted'
        ? L(lang, 'আপনার অবস্থান', 'Your location')
        : loc.status === 'asking' || loc.status === 'idle'
          ? L(lang, 'অবস্থান খোঁজা হচ্ছে…', 'Finding you…')
          : L(lang, 'ঢাকা', 'Dhaka')));

  const w = useLiveWeather(here.lat, here.lng);
  const air = useAirQuality(here.lat, here.lng);
  const hz = useNearbyHazards(here.lat, here.lng);
  const topics = assessSafety({
    weather: w.data,
    weatherLoading: w.isLoading,
    aqi: air.data?.aqi,
    pm25: air.data?.pm25,
    airLoading: air.isLoading,
    hazards: hz.items,
    hazardsLoading: hz.loading,
  });
  const overall = overallLevel(topics);
  const calm = topics.filter((t) => t.level === 'ok').length;
  const fetched = Math.max(w.data?.fetchedAt ?? 0, air.data?.fetchedAt ?? 0, hz.fetchedAt ?? 0);
  const loading = w.isLoading && !w.data;

  const headline =
    loading || overall === 'info'
      ? L(lang, 'তথ্য আনা হচ্ছে…', 'Getting live data…')
      : overall === 'alert'
        ? L(lang, 'সতর্ক থাকুন', 'Take care')
        : overall === 'warn'
          ? L(lang, 'কিছু বিষয়ে সাবধান', 'Some things to watch')
          : L(lang, 'পরিস্থিতি স্বাভাবিক', 'All clear');
  const StatusIcon = overall === 'alert' || overall === 'warn' ? ShieldAlert : ShieldCheck;
  const ring = overall === 'alert' ? '#FF8A8E' : overall === 'warn' ? colors.warn : colors.limeBright;
  const summary = [
    lang === 'bn' ? `৬টি বিষয়ের ${formatNumber(calm, lang)}টিতে কোনো ঝুঁকি নেই` : `No risk in ${calm} of 6 topics`,
    fetched ? timeAgo(new Date(fetched).toISOString(), lang) : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const refresh = async () => {
    setRefreshing(true);
    if (!dest) void refreshLocation();
    await Promise.all(['weather', 'air', 'marine', 'eonet', 'gdacs', 'quakes', 'satellite'].map((k) => qc.invalidateQueries({ queryKey: [k] }))).catch(() => {});
    setRefreshing(false);
  };
  const detail = topics.find((x) => x.key === open);

  return (
    <TabScreen
      padTop={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.lime} colors={[colors.teal]} progressViewOffset={insets.top} />}
    >
      {/* Teal header panel */}
      <View
        style={{
          backgroundColor: colors.teal,
          paddingTop: insets.top + space.screenTop,
          paddingHorizontal: space.screenX,
          paddingBottom: 28,
          borderBottomLeftRadius: radius.panel,
          borderBottomRightRadius: radius.panel,
          gap: 22,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <Txt size={32} weight={800} color={colors.white}>
            {L(lang, 'নিরাপত্তা', 'Safety')}
          </Txt>
          <Pressable
            onPress={() => setPicker(true)}
            accessibilityRole="button"
            accessibilityLabel={L(lang, 'জায়গা বদলান', 'Change place')}
            style={({ pressed }) => ({
              flexShrink: 1,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              backgroundColor: colors.deepGreen,
              borderRadius: radius.md,
              paddingHorizontal: 14,
              minHeight: 44,
              transform: [{ scale: pressed ? 0.96 : 1 }],
            })}
          >
            {dest ? <MapPin size={16} color={colors.limeBright} /> : <LocateFixed size={16} color={colors.limeBright} />}
            <Txt size={15} weight={700} color={colors.limeBright} numberOfLines={1} style={{ flexShrink: 1 }}>
              {placeName}
            </Txt>
            <ChevronDown size={16} color={colors.limeBright} />
          </Pressable>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <View style={{ width: 76, height: 76, borderRadius: 38, borderWidth: 4, borderColor: ring, alignItems: 'center', justifyContent: 'center' }}>
            <StatusIcon size={30} color={ring} />
          </View>
          <View style={{ flex: 1 }}>
            <Txt size={22} weight={800} color={colors.white}>
              {headline}
            </Txt>
            <Txt size={14} color="rgba(255,255,255,0.75)">
              {summary}
            </Txt>
          </View>
        </View>
      </View>

      <Pad gap={12}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {topics.map((r) => {
            const Icon = TOPIC_ICON[r.key];
            const tone = r.level === 'info' ? { bg: colors.paper, fg: colors.text2 } : LEVEL_TONE[r.level as Exclude<TopicLevel, 'info'>];
            const cardTone = r.level === 'warn' || r.level === 'alert' ? 'warn' : 'white';
            return (
              <Pressable
                key={r.key}
                onPress={() => setOpen(r.key)}
                accessibilityRole="button"
                accessibilityLabel={`${r.title[lang]}: ${r.value[lang]}`}
                style={({ pressed }) => ({ flexBasis: '47%', flexGrow: 1, transform: [{ scale: pressed ? 0.97 : 1 }] })}
              >
                <Card tone={cardTone} style={[{ gap: 10, minHeight: 150 }, r.level === 'alert' ? { backgroundColor: themed('#FBE1E2', '#3A1C20') } : null]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <View
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 20,
                        backgroundColor: r.level === 'ok' ? colors.okTint : r.level === 'info' ? colors.paper : colors.surface,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Icon size={20} color={colors.text} />
                    </View>
                    <ChevronRight size={18} color={colors.text3} />
                  </View>
                  <View>
                    <Txt size={16} weight={700}>
                      {r.title[lang]}
                    </Txt>
                    <Txt size={14} weight={600} color={tone.fg}>
                      {r.value[lang]}
                    </Txt>
                  </View>
                </Card>
              </Pressable>
            );
          })}
        </View>

        <View style={{ marginTop: 8 }}>
          <NewsDigest slug={dest?.slug} districtSlug={dest?.districtSlug} />
        </View>

        <View style={{ gap: 10, marginTop: 8 }}>
          <Txt size={21} weight={700}>
            {lang === 'bn' ? `${placeName}: লাইভ অবস্থা` : `${placeName}: live conditions`}
          </Txt>
          <LiveConditions lat={here.lat} lng={here.lng} name={placeName} />
        </View>

        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.limeTint, alignItems: 'center', justifyContent: 'center' }}>
            <Bell size={20} color={colors.text} />
          </View>
          <Txt size={16} weight={700} style={{ flex: 1 }}>
            {L(lang, 'অবস্থানভিত্তিক জরুরি সতর্কতা', 'Location-based emergency alerts')}
          </Txt>
          <Switch
            value={alerts}
            onValueChange={toggleAlerts}
            trackColor={{ true: colors.ink, false: colors.border }}
            thumbColor={alerts ? colors.lime : colors.white}
            accessibilityLabel={L(lang, 'অবস্থানভিত্তিক জরুরি সতর্কতা', 'Location-based emergency alerts')}
          />
        </Card>

        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Pressable
            onPress={() => router.push('/sos')}
            accessibilityRole="button"
            style={({ pressed }) => ({
              flex: 1,
              minHeight: 56,
              borderRadius: radius.pill,
              backgroundColor: colors.red,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              transform: [{ scale: pressed ? 0.97 : 1 }],
            })}
          >
            <Siren size={20} color={colors.white} />
            <Txt size={16} weight={700} color={colors.white}>
              SOS
            </Txt>
          </Pressable>
          <Pressable
            onPress={() => setNumbers(true)}
            accessibilityRole="button"
            style={({ pressed }) => ({
              flex: 1,
              minHeight: 56,
              borderRadius: radius.pill,
              backgroundColor: colors.ink,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              transform: [{ scale: pressed ? 0.97 : 1 }],
            })}
          >
            <PhoneCall size={20} color={colors.lime} />
            <Txt size={16} weight={700} color={colors.lime}>
              {L(lang, 'জরুরি নম্বর', 'Emergency numbers')}
            </Txt>
          </Pressable>
        </View>
      </Pad>

      <PlacePicker
        open={picker}
        items={all}
        current={picked}
        onClose={() => setPicker(false)}
        onPick={(slug) => {
          setPicked(slug);
          setPicker(false);
          if (!slug) void refreshLocation();
        }}
      />
      <Helplines open={numbers} onClose={() => setNumbers(false)} />
      {detail ? (
        <TopicSheet
          topic={detail}
          place={placeName}
          fetchedAt={fetched || null}
          onClose={() => setOpen(null)}
          onCall={() => {
            setOpen(null);
            setNumbers(true);
          }}
        />
      ) : null}
    </TabScreen>
  );
}

function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const { lang } = useT();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(20,21,24,0.4)' }} accessibilityLabel={L(lang, 'বন্ধ করুন', 'Close')} />
      <View style={{ maxHeight: '82%', backgroundColor: colors.paper, borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingTop: 10, paddingBottom: insets.bottom + 16 }}>
        <View style={{ alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: themed('#D3D0C6', '#2C4740') }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, marginTop: 12, marginBottom: 6 }}>
          <Txt size={23} weight={700} style={{ flex: 1 }}>
            {title}
          </Txt>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={L(lang, 'বন্ধ করুন', 'Close')} hitSlop={10}>
            <X size={24} color={colors.text} />
          </Pressable>
        </View>
        {children}
      </View>
    </Modal>
  );
}

function PlacePicker({
  open,
  items,
  current,
  onClose,
  onPick,
}: {
  open: boolean;
  items: Destination[];
  current: string | null;
  onClose: () => void;
  onPick: (slug: string | null) => void;
}) {
  const { lang } = useT();
  const [q, setQ] = useState('');
  const list = (q.trim() ? (searchDestinations(items, q) ?? []) : items).slice(0, 60);
  const row = (key: string, label: string, sub: string | null, active: boolean, onPress: () => void, Icon: LucideIcon) => (
    <Pressable
      key={key}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 12,
        borderRadius: 18,
        backgroundColor: active ? colors.limeTint : pressed ? colors.surface : 'transparent',
      })}
    >
      <Icon size={20} color={colors.teal} />
      <View style={{ flex: 1 }}>
        <Txt size={16} weight={700} numberOfLines={1}>
          {label}
        </Txt>
        {sub ? (
          <Txt size={13} color={colors.text3} numberOfLines={1}>
            {sub}
          </Txt>
        ) : null}
      </View>
    </Pressable>
  );
  return (
    <Sheet open={open} onClose={onClose} title={L(lang, 'কোন জায়গার অবস্থা দেখবেন?', 'Check which place?')}>
      <View style={{ paddingHorizontal: 20, paddingBottom: 8 }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            height: 52,
            borderRadius: 18,
            borderWidth: 2,
            borderColor: colors.border,
            backgroundColor: colors.surface,
            paddingHorizontal: 14,
          }}
        >
          <Search size={20} color={colors.text3} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder={L(lang, 'জায়গা খুঁজুন', 'Search places')}
            placeholderTextColor={colors.text4}
            style={{ flex: 1, fontSize: 16, fontFamily: uiFont(lang, 500), color: colors.text, paddingVertical: 0 }}
            accessibilityLabel={L(lang, 'জায়গা খুঁজুন', 'Search places')}
          />
        </View>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 12 }}>
        {!q.trim() ? row('me', L(lang, 'আমার বর্তমান অবস্থান', 'My current location'), null, current == null, () => onPick(null), LocateFixed) : null}
        {list.map((d) => row(d.slug, d.name[lang], d.region?.[lang] ?? null, current === d.slug, () => onPick(d.slug), MapPin))}
        {q.trim() && list.length === 0 ? (
          <Txt size={15} color={colors.text2} style={{ padding: 12 }}>
            {L(lang, 'কিছু পাওয়া যায়নি', 'Nothing found')}
          </Txt>
        ) : null}
      </ScrollView>
    </Sheet>
  );
}

function Helplines({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { lang } = useT();
  return (
    <Sheet open={open} onClose={onClose} title={L(lang, 'জরুরি নম্বর', 'Emergency numbers')}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 12, gap: 10 }}>
        <Txt size={14} color={colors.text2}>
          {L(lang, 'সব নম্বর টোল-ফ্রি। চাপলেই কল হবে।', 'All numbers are toll-free. Tap to call.')}
        </Txt>
        {HELPLINES.map((h) => (
          <Pressable
            key={h.number}
            onPress={() => Linking.openURL(`tel:${h.number}`)}
            accessibilityRole="button"
            accessibilityLabel={`${h[lang]} ${h.number}`}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 14,
              padding: 14,
              borderRadius: 22,
              backgroundColor: h.number === '999' ? colors.red : colors.surface,
              borderWidth: 2,
              borderBottomWidth: 5,
              borderColor: h.number === '999' ? '#B4262B' : colors.border,
              transform: [{ scale: pressed ? 0.98 : 1 }],
            })}
          >
            <Txt size={26} weight={800} color={h.number === '999' ? colors.white : colors.text} style={{ minWidth: 78 }}>
              {formatNumber(Number(h.number), lang).replace(/,/g, '')}
            </Txt>
            <Txt size={14.5} weight={600} color={h.number === '999' ? colors.white : colors.text2} style={{ flex: 1 }}>
              {h[lang]}
            </Txt>
            <Phone size={20} color={h.number === '999' ? colors.white : colors.teal} />
          </Pressable>
        ))}
      </ScrollView>
    </Sheet>
  );
}

const LEVEL_LABEL: Record<TopicLevel, { bn: string; en: string }> = {
  ok: { bn: 'ঝুঁকি নেই', en: 'No risk' },
  warn: { bn: 'সাবধান', en: 'Caution' },
  alert: { bn: 'বিপদ', en: 'Danger' },
  info: { bn: 'তথ্য নেই', en: 'No data' },
};

function TopicSheet({ topic, place, fetchedAt, onClose, onCall }: { topic: Topic; place: string; fetchedAt: number | null; onClose: () => void; onCall: () => void }) {
  const { lang } = useT();
  const tone = topic.level === 'info' ? { bg: colors.surface, fg: colors.text2, dot: colors.text4 } : LEVEL_TONE[topic.level];
  return (
    <Sheet open onClose={onClose} title={topic.title[lang]}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 12, gap: 14 }}>
        <View style={{ backgroundColor: tone.bg, borderRadius: 22, padding: 16, gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: tone.dot }} />
            <Txt size={14} weight={700} color={tone.fg}>
              {`${LEVEL_LABEL[topic.level][lang]} · ${place}`}
            </Txt>
          </View>
          <Txt size={19} weight={800} color={colors.text}>
            {topic.value[lang]}
          </Txt>
        </View>
        {topic.details.length ? (
          <View style={{ backgroundColor: colors.surface, borderRadius: 22, padding: 16, gap: 8 }}>
            {topic.details.map((d, i) => (
              <Txt key={i} size={15} weight={600}>
                {`• ${d[lang]}`}
              </Txt>
            ))}
          </View>
        ) : null}
        {topic.events.length ? <HazardList items={topic.events} loading={false} failed={[]} fetchedAt={fetchedAt} max={8} /> : null}
        <View style={{ backgroundColor: colors.limeTint, borderRadius: 22, padding: 16, gap: 4 }}>
          <Txt size={14} weight={700} color={colors.teal}>
            {L(lang, 'কী করবেন', 'What to do')}
          </Txt>
          <Txt size={15.5} color={colors.text}>
            {topic.advice[lang]}
          </Txt>
        </View>
        {topic.level === 'alert' || topic.level === 'warn' ? (
          <Pressable
            onPress={onCall}
            accessibilityRole="button"
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 52, borderRadius: 18, backgroundColor: colors.ink }}
          >
            <PhoneCall size={18} color={colors.lime} />
            <Txt size={16} weight={700} color={colors.lime}>
              {L(lang, 'জরুরি নম্বর', 'Emergency numbers')}
            </Txt>
          </Pressable>
        ) : null}
        <Txt size={12} color={colors.text3}>
          {`${L(lang, 'উৎস', 'Source')}: ${topic.source}${fetchedAt ? ` · ${L(lang, 'হালনাগাদ', 'Updated')} ${timeAgo(new Date(fetchedAt).toISOString(), lang)}` : ''}`}
        </Txt>
      </ScrollView>
    </Sheet>
  );
}
