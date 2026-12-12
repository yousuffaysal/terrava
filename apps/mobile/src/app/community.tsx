/**
 * S12 Community, as in `TERRAVA App v3.dc.html`: Recent / My route, the dark
 * "report conditions" card, and reports that always show their verification
 * state. Posting (with an optional photo), likes and confirmations are live.
 */
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CommunityCard, Photo, PressCard } from '@/components/home';
import { BackIcon, CameraIcon, CloseIcon, ImageIcon, SearchIcon } from '@/components/icons';
import { Reveal, RevealController, RevealProvider } from '@/components/Reveal';
import { Txt } from '@/components/Txt';
import { Button3D } from '@/components/ui';
import { useT } from '@/i18n';
import { useSession } from '@/services/auth';
import { useCreatePost, useMyReactions, useReact } from '@/services/community';
import { distanceKm, useDestinations } from '@/services/destinations';
import { useCommunityFeed } from '@/services/feed';
import { useMyLocation } from '@/services/location';
import { useSavedIds } from '@/services/saved';
import { useMyTrips } from '@/services/trips';
import { uiFont } from '@/theme/fonts';
import { colors, themed } from '@/theme/tokens';

export default function Community() {
  const { t, lang } = useT();
  const insets = useSafeAreaInsets();
  const session = useSession();
  const params = useLocalSearchParams<{ report?: string; place?: string }>();
  const feed = useCommunityFeed(50);
  const reactions = useMyReactions();
  const react = useReact();
  const trips = useMyTrips();
  const saved = useSavedIds();
  const { data: dests } = useDestinations();
  const [tab, setTab] = useState<'recent' | 'route'>('recent');
  const [composer, setComposer] = useState(params.report === '1' && !!session);
  const [composerKey, setComposerKey] = useState(0);
  const [search, setSearch] = useState<string | null>(null);
  const [reveal] = useState(() => new RevealController());

  // My route: places on my trips and in my saved list.
  const routeSlugs = useMemo(() => {
    const s = new Set<string>();
    (trips.data ?? []).forEach((tr) => tr.destination?.slug && s.add(tr.destination.slug));
    (dests?.items ?? []).forEach((d) => d.id && saved.data?.has(d.id) && s.add(d.slug));
    return s;
  }, [trips.data, saved.data, dests]);

  const posts = (feed.data ?? []).filter((p) => {
    if (tab === 'route' && !(p.destination && routeSlugs.has(p.destination.slug))) return false;
    if (search?.trim()) {
      const q = search.trim().toLowerCase();
      return [p.body, p.destination?.name.bn, p.destination?.name.en, p.author.name].some((x) => x?.toLowerCase().includes(q));
    }
    return true;
  });

  const openComposer = () => {
    if (!session) return router.push('/sign-in');
    setComposerKey((k) => k + 1);
    setComposer(true);
  };
  const toggle = (postId: string, kind: 'like' | 'confirm') => {
    if (!session) return router.push('/sign-in');
    react.mutate({ postId, kind, on: !!reactions.data?.has(`${postId}:${kind}`) });
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <View style={{ paddingTop: insets.top + 10, paddingHorizontal: 20, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <RoundButton label={t('ফিরে যান')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
          <BackIcon size={22} color={colors.text} strokeWidth={2.1} />
        </RoundButton>
        {search === null ? (
          <Txt size={19} weight={700} align="center" style={{ flex: 1 }}>
            {t('কমিউনিটি')}
          </Txt>
        ) : (
          <TextInput
            autoFocus
            value={search}
            onChangeText={setSearch}
            placeholder={t('খুঁজুন')}
            placeholderTextColor={colors.text3}
            style={{ flex: 1, height: 48, borderRadius: 24, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.outline, paddingHorizontal: 16, fontSize: 17, fontFamily: uiFont(lang, 500), color: colors.text }}
          />
        )}
        <RoundButton label={t(search === null ? 'খুঁজুন' : 'বন্ধ করুন')} onPress={() => setSearch(search === null ? '' : null)}>
          {search === null ? <SearchIcon size={22} color={colors.text} strokeWidth={2.1} /> : <CloseIcon size={20} color={colors.text} strokeWidth={2.3} />}
        </RoundButton>
      </View>

      <RevealProvider value={reveal}>
        <ScrollView
          scrollEventThrottle={16}
          onScroll={(e) => reveal.onScroll(e.nativeEvent.contentOffset.y)}
          onLayout={(e) => reveal.onViewport(e.nativeEvent.layout.height)}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: insets.bottom + 40, gap: 14 }}
        >
          <View
            ref={(node) => {
              if (node) reveal.setRoot(() => node);
            }}
            onLayout={reveal.onContentLayout}
            style={{ gap: 14 }}
          >
            {/* Recent / My route */}
            <View style={{ flexDirection: 'row', gap: 6, backgroundColor: themed('#E9E7E0', '#1C352E'), borderRadius: 20, padding: 5 }}>
              {(['recent', 'route'] as const).map((k) => {
                const on = tab === k;
                return (
                  <Pressable
                    key={k}
                    onPress={() => setTab(k)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: on }}
                    style={{
                      flex: 1,
                      height: 46,
                      borderRadius: 16,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: on ? colors.surface : 'transparent',
                      borderBottomWidth: on ? 3 : 0,
                      borderBottomColor: themed('#D3D0C6', '#2C4740'),
                    }}
                  >
                    <Txt size={17} weight={600}>
                      {t(k === 'recent' ? 'সাম্প্রতিক' : 'আমার রুট')}
                    </Txt>
                  </Pressable>
                );
              })}
            </View>

            {/* Report CTA */}
            <View style={{ paddingBottom: 5 }}>
              <View style={{ position: 'absolute', left: 0, right: 0, top: 5, bottom: 0, borderRadius: 24, backgroundColor: '#000000' }} />
              <PressCard
                onPress={openComposer}
                label={t('এখানকার পরিস্থিতি জানান')}
                style={{ backgroundColor: colors.ink, borderRadius: 24, paddingVertical: 14, paddingRight: 14, paddingLeft: 18, flexDirection: 'row', alignItems: 'center', gap: 12 }}
              >
                <View style={{ flex: 1 }}>
                  <Txt size={17.5} weight={700} color={colors.white}>
                    {t('এখানকার পরিস্থিতি জানান')}
                  </Txt>
                  <Txt size={14.5} color={colors.text5}>
                    {t('ছবি বা ভিডিওসহ রিপোর্ট করুন')}
                  </Txt>
                </View>
                <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' }}>
                  <CameraIcon size={24} color={colors.ink} strokeWidth={2.2} />
                </View>
              </PressCard>
            </View>

            {posts.map((p, i) => (
              <Reveal key={p.id} delay={Math.min(i, 3) * 60}>
                <CommunityCard
                  post={p}
                  photoHeight={150}
                  liked={reactions.data?.has(`${p.id}:like`)}
                  confirmed={reactions.data?.has(`${p.id}:confirm`)}
                  onLike={() => toggle(p.id, 'like')}
                  onConfirm={() => toggle(p.id, 'confirm')}
                />
              </Reveal>
            ))}

            {!feed.isLoading && posts.length === 0 ? (
              <View style={{ backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, borderBottomWidth: 5, borderRadius: 24, padding: 18, gap: 4 }}>
                <Txt size={17} weight={700}>
                  {feed.isError ? t('আপডেট আনা যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।') : t(tab === 'route' ? 'আপনার রুটে এখনো কোনো রিপোর্ট নেই' : 'এখনো কোনো রিপোর্ট নেই')}
                </Txt>
                <Txt size={15} color={colors.text2}>
                  {t('প্রথম রিপোর্টটি আপনিই দিন, অন্য ভ্রমণকারীরা উপকৃত হবেন।')}
                </Txt>
              </View>
            ) : null}
          </View>
        </ScrollView>
      </RevealProvider>

      <Composer key={composerKey} open={composer} onClose={() => setComposer(false)} initialPlace={params.place} />
    </View>
  );
}

function RoundButton({ label, onPress, children }: { label: string; onPress: () => void; children: React.ReactNode }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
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
      {children}
    </Pressable>
  );
}

function Composer({ open, onClose, initialPlace }: { open: boolean; onClose: () => void; initialPlace?: string }) {
  const { t, lang } = useT();
  const insets = useSafeAreaInsets();
  const { data } = useDestinations();
  const loc = useMyLocation();
  const create = useCreatePost();
  const places = useMemo(
    () => (data?.items ?? []).filter((d) => d.id).sort((a, b) => distanceKm(loc.coords, a) - distanceKm(loc.coords, b)),
    [data, loc.coords],
  );
  const [place, setPlace] = useState<string | null>(initialPlace ?? null);
  const [body, setBody] = useState('');
  const [photo, setPhoto] = useState<{ uri: string; mime: string } | null>(null);
  const [failed, setFailed] = useState(false);

  const pick = async (camera: boolean) => {
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7, allowsEditing: true, aspect: [4, 3] };
    if (camera) {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return;
    }
    const res = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    const a = res.canceled ? null : res.assets[0];
    if (a) setPhoto({ uri: a.uri, mime: a.mimeType ?? 'image/jpeg' });
  };

  const submit = () => {
    setFailed(false);
    const dest = places.find((d) => d.slug === place);
    create.mutate(
      { body, destinationId: dest?.id, photo: photo ?? undefined },
      {
        onSuccess: () => {
          setBody('');
          setPhoto(null);
          onClose();
        },
        onError: () => setFailed(true),
      },
    );
  };

  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(20,21,24,0.4)' }} accessibilityLabel={t('বন্ধ করুন')} />
      <View style={{ backgroundColor: colors.paper, borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingTop: 10, paddingHorizontal: 20, paddingBottom: insets.bottom + 16, gap: 16 }}>
        <View style={{ alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: themed('#D3D0C6', '#2C4740') }} />
        <Txt size={23} weight={700}>
          {t('এখানকার পরিস্থিতি জানান')}
        </Txt>
        <View style={{ gap: 8 }}>
          <Txt size={15} weight={600} color={colors.text2}>
            {t('কোথায়?')}
          </Txt>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} keyboardShouldPersistTaps="handled">
            {places.slice(0, 20).map((d) => {
              const on = place === d.slug;
              return (
                <Pressable
                  key={d.slug}
                  onPress={() => setPlace(on ? null : d.slug)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  style={{ height: 40, paddingHorizontal: 14, borderRadius: 14, justifyContent: 'center', backgroundColor: on ? colors.teal : colors.surface, borderWidth: 2, borderColor: on ? colors.teal : colors.border }}
                >
                  <Txt size={15} weight={600} color={on ? colors.limeBright : colors.text}>
                    {d.name[lang]}
                  </Txt>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
        <TextInput
          value={body}
          onChangeText={setBody}
          placeholder={t('রাস্তা, আবহাওয়া, ভিড় বা নিরাপত্তা নিয়ে যা দেখছেন লিখুন')}
          placeholderTextColor={colors.text3}
          multiline
          maxLength={1000}
          style={{
            minHeight: 110,
            maxHeight: 180,
            borderRadius: 20,
            backgroundColor: colors.surface,
            borderWidth: 2,
            borderColor: colors.outline,
            borderBottomWidth: 5,
            padding: 16,
            fontSize: 17,
            fontFamily: uiFont(lang, 400),
            color: colors.text,
            textAlignVertical: 'top',
          }}
        />
        {photo ? (
          <View>
            <Photo source={{ uri: photo.uri }} radius={20} style={{ height: 150 }} />
            <Pressable
              onPress={() => setPhoto(null)}
              accessibilityRole="button"
              accessibilityLabel={t('মুছুন')}
              style={{ position: 'absolute', top: 10, right: 10, width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}
            >
              <CloseIcon size={18} color={colors.text} strokeWidth={2.4} />
            </Pressable>
          </View>
        ) : (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <PickButton icon={<CameraIcon size={20} color={colors.text} strokeWidth={2.2} />} label={t('ছবি তুলুন')} onPress={() => pick(true)} />
            <PickButton icon={<ImageIcon size={20} color={colors.text} strokeWidth={2.2} />} label={t('গ্যালারি')} onPress={() => pick(false)} />
          </View>
        )}
        {failed ? (
          <Txt size={15} color={colors.red}>
            {t('পাঠানো যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।')}
          </Txt>
        ) : null}
        <Txt size={13.5} color={colors.text3}>
          {t('অন্য তিনজন ভ্রমণকারী নিশ্চিত করলে রিপোর্টটি যাচাইকৃত হবে।')}
        </Txt>
        <Button3D label={create.isPending ? t('পাঠানো হচ্ছে…') : t('রিপোর্ট পাঠান')} disabled={body.trim().length < 5 || create.isPending} onPress={submit} />
      </View>
    </Modal>
  );
}

function PickButton({ icon, label, onPress }: { icon: React.ReactNode; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => ({
        flex: 1,
        height: 50,
        borderRadius: 16,
        backgroundColor: colors.surface,
        borderWidth: 2,
        borderColor: colors.border,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        transform: [{ scale: pressed ? 0.97 : 1 }],
      })}
    >
      {icon}
      <Txt size={16} weight={600}>
        {label}
      </Txt>
    </Pressable>
  );
}
