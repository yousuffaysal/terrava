/**
 * S21 Share card builder: make the trip recap card from the design handoff for
 * any trip — place, starting point, own photo, caption, dates, days, places,
 * friends, theme — with a live preview, then share it (system share sheet),
 * save it to Photos, and keep it in the profile (Supabase) to reopen later.
 *
 * Params: ?slug=<destination> to start from a place, ?id=<card id> to edit a saved card.
 */
import * as MediaLibrary from 'expo-media-library';
import { router, useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { ArrowUpDown, ChevronLeft, Download, ImagePlus, MapPin, Minus, Navigation, Plus, RotateCcw, Search, Share2, Trash2, X } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { captureRef } from 'react-native-view-shot';

import { ChipButton, Field, Input, Section } from '@/components/form';
import { CARD_H, CARD_W, TripShareCard } from '@/components/TripShareCard';
import { Txt } from '@/components/Txt';
import { Button3D, IconButton } from '@/components/ui';
import { useT } from '@/i18n';
import { useSession } from '@/services/auth';
import { usePlaceSearch, type AnyPlace } from '@/services/areaSearch';
import { distanceKm, photoOf, useDestinations, type Destination } from '@/services/destinations';
import { DHAKA, useMyLocation } from '@/services/location';
import { pickPhoto, type PickedPhoto } from '@/services/profile';
import {
  addDays,
  badgeFor,
  CardError,
  realDriveMin,
  roughDriveMin,
  roughRoadKm,
  SUBTITLES,
  tripDates,
  useCard,
  useDeleteCard,
  useSaveCard,
  useTripRoute,
  type CardData,
  type CardPoint,
  type BadgeKind,
  type CardTheme,
  type SavedCard,
} from '@/services/shareCards';
import { uiFont } from '@/theme/fonts';
import { colors, space, themed } from '@/theme/tokens';

const CITIES: { bn: string; en: string; lat: number; lng: number }[] = [
  { bn: 'ঢাকা', en: 'Dhaka', lat: 23.8103, lng: 90.4125 },
  { bn: 'নারায়ণগঞ্জ', en: 'Narayanganj', lat: 23.6238, lng: 90.5 },
  { bn: 'গাজীপুর', en: 'Gazipur', lat: 23.9999, lng: 90.4203 },
  { bn: 'চট্টগ্রাম', en: 'Chattogram', lat: 22.3569, lng: 91.7832 },
  { bn: 'সিলেট', en: 'Sylhet', lat: 24.8949, lng: 91.8687 },
  { bn: 'রাজশাহী', en: 'Rajshahi', lat: 24.3745, lng: 88.6042 },
  { bn: 'খুলনা', en: 'Khulna', lat: 22.8456, lng: 89.5403 },
  { bn: 'বরিশাল', en: 'Barishal', lat: 22.701, lng: 90.3535 },
  { bn: 'রংপুর', en: 'Rangpur', lat: 25.7439, lng: 89.2752 },
  { bn: 'ময়মনসিংহ', en: 'Mymensingh', lat: 24.7471, lng: 90.4203 },
  { bn: 'কুমিল্লা', en: 'Cumilla', lat: 23.4607, lng: 91.1809 },
];

const THEMES: { key: CardTheme; label: string; bg: string; fg: string }[] = [
  { key: 'green', label: 'সবুজ', bg: colors.teal, fg: colors.lime },
  { key: 'night', label: 'রাত', bg: colors.ink, fg: colors.lime },
  { key: 'paper', label: 'কাগজ', bg: '#ECE7DA', fg: colors.teal },
];

const today = () => new Date().toISOString().slice(0, 10);

function cardFromPlace(d: Destination, from: CardPoint): CardData {
  const photo = photoOf(d);
  return {
    destinationSlug: d.slug,
    title: d.name.en,
    subtitle: 'ADVENTURE',
    placeLine: d.region ? `${d.name.en}, ${d.region.en}` : d.name.en,
    caption: '',
    dayNo: 1,
    photo: typeof photo === 'number' ? photo : typeof photo === 'string' ? photo : (photo as { uri?: string } | undefined)?.uri ?? null,
    from,
    to: { name: d.name.en, lat: d.lat, lng: d.lng },
    startDate: addDays(today(), -2),
    days: 3,
    places: 3,
    friends: 0,
    theme: 'green',
    badge: badgeFor(d.categories),
  };
}

export default function ShareCardScreen() {
  const { id, slug } = useLocalSearchParams<{ id?: string; slug?: string }>();
  const saved = useCard(id);
  const { data: dests } = useDestinations();
  const loc = useMyLocation();

  if (id && saved.isLoading) return <Loading />;
  const list = dests?.items ?? [];
  if (!list.length) return <Loading />;

  const home: CardPoint =
    loc.status === 'granted' && loc.placeNames
      ? { name: loc.placeNames.en.split(', ').pop() || 'Dhaka', lat: loc.coords.lat, lng: loc.coords.lng }
      : { name: 'Dhaka', lat: DHAKA.lat, lng: DHAKA.lng };
  const savedCard = id ? saved.data : null;
  const place = list.find((d) => d.slug === (savedCard?.destinationSlug ?? slug)) ?? list.find((d) => d.slug === 'sajek-valley') ?? list[0];
  const initial: CardData = savedCard ? { ...savedCard, badge: badgeFor(place?.categories) } : cardFromPlace(place, home);
  return <Builder key={savedCard?.id ?? place.slug} initial={initial} saved={savedCard ?? null} places={list} home={home} />;
}

function Loading() {
  return (
    <View style={{ flex: 1, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator color={colors.teal} />
    </View>
  );
}

function Builder({ initial, saved, places, home }: { initial: CardData; saved: SavedCard | null; places: Destination[]; home: CardPoint }) {
  const { t, lang } = useT();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const session = useSession();
  const [card, setCard] = useState<CardData>(initial);
  const [newPhoto, setNewPhoto] = useState<PickedPhoto | null>(null);
  // What the route fields show (in the app language); the card itself uses English names.
  const [fromLabel, setFromLabel] = useState(() => cityLabel(initial.from.name, lang) ?? initial.from.name);
  const [toLabel, setToLabel] = useState(() => places.find((d) => d.slug === initial.destinationSlug)?.name[lang] ?? initial.to.name);
  const [picker, setPicker] = useState<'from' | 'to' | null>(null);
  const [busy, setBusy] = useState<'share' | 'save' | null>(null);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [cardId, setCardId] = useState<string | undefined>(saved?.id);
  const cardRef = useRef<ComponentRef<typeof View>>(null);
  const route = useTripRoute(card.from, card.to);
  const save = useSaveCard();
  const remove = useDeleteCard();

  // Road distance and driving time from the route service; a straight-line estimate shows at once
  // (marked ≈) until it arrives, or if it can't be reached.
  const roadKm = route.data?.km ?? null;
  const km = roadKm ?? roughRoadKm(card.from, card.to);
  const driveMin = route.data?.min ? realDriveMin(route.data.min) : roughDriveMin(km);
  const estimated = roadKm == null;
  const previewW = Math.min(width - 40, 420);
  const set = (patch: Partial<CardData>) => {
    setCard((c) => ({ ...c, ...patch }));
    setNote(null);
  };
  const destPlace = places.find((d) => d.slug === card.destinationSlug);

  async function choosePhoto(camera: boolean) {
    try {
      const p = await pickPhoto(camera);
      if (!p) return;
      setNewPhoto(p);
      set({ photo: p.uri });
    } catch {
      setNote({ ok: false, text: t('ছবিটা নেওয়া গেল না। আবার চেষ্টা করুন।') });
    }
  }

  /** Renders the card to a 1080 × 1350 JPEG. */
  const capture = (result: 'tmpfile' | 'base64') => captureRef(cardRef, { format: 'jpg', quality: 0.92, width: CARD_W, height: CARD_H, result });

  /** Keeps the card in the profile (signed in only). Never blocks sharing. */
  async function persist() {
    if (!session) return false;
    const imageBase64 = await capture('base64');
    const savedId = await save.mutateAsync({ id: cardId, data: card, km, driveMin, newPhoto, imageBase64 });
    setCardId(savedId);
    setNewPhoto(null);
    return true;
  }

  async function share() {
    setBusy('share');
    setNote(null);
    try {
      const uri = await capture('tmpfile');
      if (!(await Sharing.isAvailableAsync())) throw new Error('sharing unavailable');
      await Sharing.shareAsync(uri, { mimeType: 'image/jpeg', UTI: 'public.jpeg', dialogTitle: t('শেয়ার কার্ড') });
      const kept = await persist().catch(() => false);
      setNote({ ok: true, text: kept ? t('কার্ডটা আপনার প্রোফাইলেও জমা থাকল।') : t('শেয়ার হয়েছে। সাইন ইন করলে কার্ডগুলো প্রোফাইলে জমা থাকবে।') });
    } catch (e) {
      setNote({ ok: false, text: e instanceof CardError ? t('কার্ড জমা রাখা গেল না। ইন্টারনেট দেখে আবার চেষ্টা করুন।') : t('শেয়ার করা গেল না। আবার চেষ্টা করুন।') });
    } finally {
      setBusy(null);
    }
  }

  async function saveToPhotos() {
    setBusy('save');
    setNote(null);
    try {
      const perm = await MediaLibrary.requestPermissionsAsync(true);
      if (!perm.granted) {
        setNote({ ok: false, text: t('ছবি সেভ করতে Photos-এর অনুমতি দিন (Settings)।') });
        return;
      }
      const uri = await capture('tmpfile');
      await MediaLibrary.Asset.create(uri.startsWith('file://') ? uri : `file://${uri}`);
      const kept = await persist().catch(() => false);
      setNote({ ok: true, text: kept ? t('ফোনের গ্যালারিতে আর প্রোফাইলে সেভ হয়েছে।') : t('ফোনের গ্যালারিতে সেভ হয়েছে।') });
    } catch {
      setNote({ ok: false, text: t('সেভ করা গেল না। আবার চেষ্টা করুন।') });
    } finally {
      setBusy(null);
    }
  }

  function confirmDelete() {
    if (!saved) return;
    Alert.alert(t('কার্ডটা মুছে ফেলবেন?'), t('প্রোফাইল থেকে কার্ড আর ছবি মুছে যাবে।'), [
      { text: t('বাতিল'), style: 'cancel' },
      {
        text: t('মুছে ফেলুন'),
        style: 'destructive',
        onPress: () => void remove.mutateAsync({ ...saved, id: cardId ?? saved.id }).then(() => router.back()).catch(() => setNote({ ok: false, text: t('মোছা গেল না। আবার চেষ্টা করুন।') })),
      },
    ]);
  }

  const { range, year } = tripDates(card.startDate, card.days);

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.paper }}>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: space.screenX, paddingBottom: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton icon={ChevronLeft} label={t('ফিরে যান')} onPress={() => router.back()} />
        <Txt size={19} weight={800}>
          {t('শেয়ার কার্ড')}
        </Txt>
        {saved ? <IconButton icon={Trash2} label={t('কার্ডটা মুছুন')} onPress={confirmDelete} /> : <View style={{ width: 48 }} />}
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: insets.bottom + 130, gap: 26 }} showsVerticalScrollIndicator={false}>
        {/* Live preview — this exact view is captured */}
        <View style={{ alignItems: 'center' }}>
          <View style={{ borderRadius: 18, overflow: 'hidden', shadowColor: colors.ink, shadowOpacity: 0.25, shadowRadius: 22, shadowOffset: { width: 0, height: 16 }, elevation: 10, backgroundColor: colors.teal }}>
            <View ref={cardRef} collapsable={false}>
              <TripShareCard data={card} width={previewW} km={km} driveMin={driveMin} estimated={estimated} path={route.data?.path ?? null} />
            </View>
          </View>
          {route.isLoading ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 }}>
              <ActivityIndicator size="small" color={colors.teal} />
              <Txt size={13} color={colors.text3}>
                {t('রাস্তার রুট খোঁজা হচ্ছে…')}
              </Txt>
            </View>
          ) : null}
        </View>

        <View style={{ paddingHorizontal: space.screenX, gap: 26 }}>
          <Section title={t('রুট')} note={t('যেকোনো দুটো জায়গার নাম লিখুন, কার্ড নিজে থেকেই তৈরি হবে')}>
            <View style={{ backgroundColor: colors.surface, borderRadius: 22, borderWidth: 2, borderBottomWidth: 4, borderColor: colors.border }}>
              <RouteField label={t('কোথা থেকে')} value={fromLabel} dot={colors.ink} onPress={() => setPicker('from')} />
              <View style={{ height: 2, backgroundColor: colors.border, marginLeft: 46 }} />
              <RouteField label={t('কোথায়')} value={toLabel} dot={colors.lime} onPress={() => setPicker('to')} />
              <Pressable
                onPress={() => {
                  // Swap ends: the title and photo follow the new destination.
                  const to = card.from;
                  set({ from: card.to, to, title: to.name, placeLine: to.name, destinationSlug: null, badge: keywordBadge(to.name), photo: newPhoto ? card.photo : null });
                  setFromLabel(toLabel);
                  setToLabel(fromLabel);
                }}
                accessibilityRole="button"
                accessibilityLabel={t('উল্টে দিন')}
                hitSlop={8}
                style={{ position: 'absolute', right: 14, top: '50%', marginTop: -22, width: 44, height: 44, borderRadius: 22, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}
              >
                <ArrowUpDown size={20} color={colors.lime} strokeWidth={2.4} />
              </Pressable>
            </View>
          </Section>

          <Section title={t('ছবি')} note={t('পোলারয়েডে আপনার ট্রিপের সেরা ছবিটা দিন')}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <ChipButton icon={ImagePlus} label={t('গ্যালারি')} active={false} onPress={() => void choosePhoto(false)} />
              {Platform.OS !== 'web' ? <ChipButton icon={ImagePlus} label={t('ক্যামেরা')} active={false} onPress={() => void choosePhoto(true)} /> : null}
              {destPlace && (newPhoto || card.photo !== initial.photo) ? (
                <ChipButton
                  icon={RotateCcw}
                  label={t('জায়গার ছবি')}
                  active={false}
                  onPress={() => {
                    setNewPhoto(null);
                    set({ photo: cardFromPlace(destPlace, card.from).photo });
                  }}
                />
              ) : null}
            </View>
          </Section>

          <Section title={t('লেখা')}>
            <Field label={t('শিরোনাম')} hint={t('ইংরেজিতে, বড় করে দেখাবে')}>
              <Input value={card.title} onChangeText={(v) => set({ title: v.replace(/[\r\n]/g, '') })} maxLength={18} autoCapitalize="characters" autoCorrect={false} />
            </Field>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {SUBTITLES.map((s) => (
                <ChipButton key={s} small label={s} active={card.subtitle === s} onPress={() => set({ subtitle: s })} />
              ))}
            </View>
            <Field label={t('ছবির ক্যাপশন')} hint={`${card.caption.length}/32`}>
              <Input value={card.caption} onChangeText={(v) => set({ caption: v })} maxLength={32} placeholder={t('যেমন: Morning above the clouds')} />
            </Field>
            <Stepper label={t('ছবিটা কোন দিনের')} value={card.dayNo} display={`DAY ${card.dayNo}`} min={1} max={Math.max(card.days, 1)} onChange={(v) => set({ dayNo: v })} />
          </Section>

          <Section title={t('ট্রিপের তথ্য')}>
            <Stepper label={t('শুরুর তারিখ')} value={0} display={`${range} ${year}`} onStep={(d) => set({ startDate: addDays(card.startDate, d) })} />
            <Stepper
              label={t('কত দিন')}
              value={card.days}
              display={lang === 'bn' ? `${card.days} দিন` : `${card.days} days`}
              min={1}
              max={30}
              onChange={(v) => set({ days: v, dayNo: Math.min(card.dayNo, v) })}
            />
            <Stepper label={t('কয়টা জায়গা ঘুরেছেন')} value={card.places} display={String(card.places)} min={1} max={99} onChange={(v) => set({ places: v })} />
            <Stepper label={t('সাথে কতজন বন্ধু')} value={card.friends} display={card.friends === 0 ? t('একা') : String(card.friends)} min={0} max={99} onChange={(v) => set({ friends: v })} />
          </Section>

          <Section title={t('থিম')}>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {THEMES.map((th) => {
                const active = card.theme === th.key;
                return (
                  <Pressable
                    key={th.key}
                    onPress={() => set({ theme: th.key })}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    style={{ flex: 1, height: 64, borderRadius: 18, backgroundColor: th.bg, borderWidth: 3, borderColor: active ? colors.text : 'transparent', alignItems: 'center', justifyContent: 'center' }}
                  >
                    <Txt size={15.5} weight={800} color={th.fg}>
                      {t(th.label)}
                    </Txt>
                  </Pressable>
                );
              })}
            </View>
          </Section>

          {note ? (
            <View style={{ backgroundColor: note.ok ? colors.okTint : themed('#FBE1E2', '#3A1C20'), borderRadius: 16, padding: 14 }}>
              <Txt color={(note.ok ? colors.text : colors.ink)} size={14.5} weight={600}>
                {note.text}
              </Txt>
            </View>
          ) : null}
        </View>
      </ScrollView>

      {/* Actions */}
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: space.screenX, paddingTop: 12, paddingBottom: insets.bottom + 12, backgroundColor: colors.paper, flexDirection: 'row', gap: 10 }}>
        <Button3D label={t('শেয়ার করুন')} icon={Share2} tone="ink" style={{ flex: 1 }} busy={busy === 'share' ? <ActivityIndicator color={colors.white} /> : undefined} disabled={!!busy} onPress={() => void share()} />
        <Pressable
          onPress={() => void saveToPhotos()}
          disabled={!!busy}
          accessibilityRole="button"
          accessibilityLabel={t('গ্যালারিতে সেভ করুন')}
          style={{ width: 62, height: 62, borderRadius: 20, backgroundColor: colors.lime, borderWidth: 2, borderBottomWidth: 6, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}
        >
          {busy === 'save' ? <ActivityIndicator color={colors.ink} /> : <Download size={24} color={colors.ink} strokeWidth={2.4} />}
        </Pressable>
      </View>

      <PlacePicker
        mode={picker}
        places={places}
        home={home}
        onClose={() => setPicker(null)}
        onPick={(pick) => {
          const mode = picker;
          setPicker(null);
          if (mode === 'from') {
            setFromLabel(pick.label);
            set({ from: pick.point });
            return;
          }
          setToLabel(pick.label);
          const d = pick.dest;
          if (d) {
            const next = cardFromPlace(d, card.from);
            // Keep what the traveller already set about the trip; switch the place-specific parts.
            set({ destinationSlug: d.slug, title: next.title, placeLine: next.placeLine, to: next.to, badge: next.badge, photo: newPhoto ? card.photo : next.photo });
          } else {
            const pt = pick.point;
            set({ destinationSlug: null, title: pt.name, placeLine: pick.placeLine, to: pt, badge: keywordBadge(pick.placeLine), photo: newPhoto ? card.photo : null });
          }
        }}
      />
    </KeyboardAvoidingView>
  );
}

/** − value + row. With onStep the value is free (dates); with onChange it is clamped to min…max. */
function Stepper({ label, display, value, min = 0, max = 99, onChange, onStep }: { label: string; display: string; value: number; min?: number; max?: number; onChange?: (v: number) => void; onStep?: (d: number) => void }) {
  const { t } = useT();
  const step = (d: number) => (onStep ? onStep(d) : onChange?.(Math.min(max, Math.max(min, value + d))));
  const btn = (d: number, Icon: typeof Plus, off: boolean) => (
    <Pressable
      onPress={() => step(d)}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={d > 0 ? t('বাড়ান') : t('কমান')}
      hitSlop={6}
      style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: off ? colors.border : colors.ink, alignItems: 'center', justifyContent: 'center' }}
    >
      <Icon size={20} color={off ? colors.text4 : colors.lime} strokeWidth={2.6} />
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderRadius: 18, borderWidth: 2, borderColor: colors.border, padding: 8, paddingLeft: 14 }}>
      <Txt size={15} weight={700} color={colors.text2} style={{ flex: 1 }}>
        {label}
      </Txt>
      {btn(-1, Minus, !onStep && value <= min)}
      <Txt size={16} weight={800} align="center" style={{ minWidth: 92 }} numberOfLines={1}>
        {display}
      </Txt>
      {btn(1, Plus, !onStep && value >= max)}
    </View>
  );
}

/** A tappable row of the route box: dot, small label, chosen place. */
function RouteField({ label, value, dot, onPress }: { label: string; value: string; dot: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label}: ${value}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, paddingLeft: 16, paddingRight: 70 }}>
      <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: dot, borderWidth: 3, borderColor: colors.ink }} />
      <View style={{ flex: 1 }}>
        <Txt size={13} weight={700} color={colors.text3}>
          {label}
        </Txt>
        <Txt size={17} weight={800} numberOfLines={1}>
          {value}
        </Txt>
      </View>
    </Pressable>
  );
}

const cityLabel = (en: string, lang: 'bn' | 'en') => {
  const c = CITIES.find((x) => x.en === en);
  return c ? c[lang] : null;
};

/** A badge from the words in a place name, for places outside the curated list. */
function keywordBadge(name: string): BadgeKind {
  const s = name.toLowerCase();
  if (/beach|sea|island|dwip|char |kuakata|cox|saint martin|patenga/.test(s)) return 'sea';
  if (/hill|para|mountain|tila|valley|sajek|bandarban|nilgiri|keokradong|peak|tong/.test(s)) return 'mountain';
  if (/tea|bagan|garden|sreemangal|srimangal/.test(s)) return 'tea';
  if (/forest|swamp|sundarban|national park|eco park|ratargul|lawachara/.test(s)) return 'forest';
  if (/river|haor|lake|beel|waterfall|jhorna|falls|tanguar|kaptai/.test(s)) return 'river';
  if (/fort|palace|mosque|temple|museum|nagar|vihara|rajbari|mahasthan|zamindar/.test(s)) return 'history';
  return 'explorer';
}

type Pick = { label: string; point: CardPoint; placeLine: string; dest: Destination | null };

/**
 * Search for either end of the route: the app's curated places first (they bring
 * a photo and badge), then any town, upazila, village or landmark in Bangladesh.
 */
function PlacePicker({ mode, places, home, onClose, onPick }: { mode: 'from' | 'to' | null; places: Destination[]; home: CardPoint; onClose: () => void; onPick: (p: Pick) => void }) {
  const { t, lang } = useT();
  const insets = useSafeAreaInsets();
  const loc = useMyLocation();
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  useEffect(() => {
    const id = setTimeout(() => setDebounced(q), 320);
    return () => clearTimeout(id);
  }, [q]);
  const remote = usePlaceSearch(debounced);
  const query = q.trim().toLowerCase();

  const curated = useMemo(() => {
    if (!query) return mode === 'to' ? places : [];
    return places.filter((d) => d.name.bn.includes(q.trim()) || d.name.en.toLowerCase().includes(query) || d.region?.en.toLowerCase().includes(query) || d.region?.bn.includes(q.trim())).slice(0, 8);
  }, [query, q, places, mode]);

  const pickDest = (d: Destination) => onPick({ label: d.name[lang], point: { name: d.name.en, lat: d.lat, lng: d.lng }, placeLine: d.region ? `${d.name.en}, ${d.region.en}` : d.name.en, dest: d });
  const pickAny = (p: AnyPlace) => {
    // A curated place right there (within 5 km) brings its photo and badge.
    const near = mode === 'to' ? places.map((d) => ({ d, km: distanceKm(p, d) })).filter((x) => x.km <= 5).sort((a, b) => a.km - b.km)[0]?.d : undefined;
    if (near) return pickDest(near);
    onPick({
      label: lang === 'bn' ? p.bn : p.en,
      point: { name: p.en, lat: p.lat, lng: p.lng },
      placeLine: p.districtEn ? `${p.en}, ${p.districtEn}` : p.en,
      dest: null,
    });
  };

  const row = (key: string, title: string, sub: string | null, onPress: () => void, icon?: ReactNode) => (
    <Pressable key={key} onPress={onPress} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: 16, borderWidth: 2, borderColor: colors.border, paddingVertical: 12, paddingHorizontal: 14 }}>
      {icon ?? <MapPin size={18} color={colors.teal} />}
      <View style={{ flex: 1 }}>
        <Txt size={16.5} weight={700} numberOfLines={1}>
          {title}
        </Txt>
        {sub ? (
          <Txt size={13.5} color={colors.text3} numberOfLines={1}>
            {sub}
          </Txt>
        ) : null}
      </View>
    </Pressable>
  );

  const anyPlaces = (remote.data ?? []).filter((p) => !curated.some((d) => d.name.en.toLowerCase() === p.en.toLowerCase()));

  return (
    <Modal visible={!!mode} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose} onShow={() => setQ('')}>
      <View style={{ flex: 1, backgroundColor: colors.paper, paddingTop: 16 }}>
        <View style={{ paddingHorizontal: space.screenX, paddingBottom: 12, gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Txt size={20} weight={800}>
              {mode === 'from' ? t('কোথা থেকে রওনা দিলেন?') : t('কোথায় গিয়েছিলেন?')}
            </Txt>
            <IconButton icon={X} label={t('বন্ধ করুন')} onPress={onClose} />
          </View>
          <View style={{ height: 52, borderRadius: 18, borderWidth: 2, borderColor: colors.outline, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, gap: 8 }}>
            <Search size={18} color={colors.text3} />
            <TextInput
              value={q}
              onChangeText={setQ}
              placeholder={t('জায়গা, উপজেলা বা গ্রামের নাম')}
              placeholderTextColor={colors.text4}
              autoFocus
              autoCorrect={false}
              style={{ flex: 1, fontSize: 16, fontFamily: uiFont(lang, 600), color: colors.text }}
            />
            {remote.isFetching ? <ActivityIndicator size="small" color={colors.teal} /> : null}
          </View>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: space.screenX, paddingBottom: insets.bottom + 20, gap: 8 }}>
          {mode === 'from' && !query ? (
            <>
              {loc.status === 'granted' ? row('home', t('আমার লোকেশন'), loc.place, () => onPick({ label: loc.place ?? t('আমার লোকেশন'), point: home, placeLine: home.name, dest: null }), <Navigation size={18} color={colors.teal} />) : null}
              {CITIES.map((c) => row(c.en, c[lang], null, () => onPick({ label: c[lang], point: { name: c.en, lat: c.lat, lng: c.lng }, placeLine: c.en, dest: null })))}
            </>
          ) : null}
          {curated.map((d) => row(d.slug, d.name[lang], d.region?.[lang] ?? null, () => pickDest(d)))}
          {query && anyPlaces.length ? (
            <Txt size={13} weight={700} color={colors.text3} style={{ marginTop: 6 }}>
              {t('বাংলাদেশের অন্যান্য জায়গা')}
            </Txt>
          ) : null}
          {query ? anyPlaces.map((p) => row(p.key, lang === 'bn' ? p.bn : p.en, lang === 'bn' ? p.districtBn : p.districtEn, () => pickAny(p))) : null}
          {query.length >= 2 && !remote.isFetching && !curated.length && !anyPlaces.length && debounced === q ? (
            <Txt size={15} color={colors.text3} align="center" style={{ marginTop: 30 }}>
              {t('কোনো জায়গা পাওয়া যায়নি')}
            </Txt>
          ) : null}
        </ScrollView>
      </View>
    </Modal>
  );
}
