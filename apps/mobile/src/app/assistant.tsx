/**
 * S13 Travel assistant, as in `TERRAVA App v3.dc.html`: ink question bubbles,
 * white answer bubbles with the lime compass avatar, a checklist that can be
 * added to the next trip's packing list, typing dots, suggestion chips and the
 * ink-bordered composer. Answers come from the `ai-assistant` Edge Function.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { Backpack, CloudSun, Map as MapIcon, TreePine } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View, type ScrollViewInstance, type TextInputInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Photo } from '@/components/home';
import { BackIcon, CheckIcon, ChevronRightIcon, MicIcon, NavExploreIcon, PlusIcon, SendIcon } from '@/components/icons';
import { Markdown } from '@/components/Markdown';
import { TileMap, mapConfigured } from '@/components/TileMap';
import { Txt } from '@/components/Txt';
import { Button3D, Raised } from '@/components/ui';
import { toBanglaDigits, useT } from '@/i18n';
import { useAddToPacking, useAskAssistant, useAssistantHistory, type AskError, type ChatMessage } from '@/services/assistant';
import { useSession } from '@/services/auth';
import { photoOf, useDestinations, type Destination } from '@/services/destinations';
import { uiFont } from '@/theme/fonts';
import { colors, live } from '@/theme/tokens';

const STARTERS = ['এই মাসে কোথায় যাব?', 'ভিড় কম কোথায়?', 'পাহাড়ে যেতে কী কী নিয়ে যাব?'];

const IDEAS = live(() => ([
  { icon: MapIcon, tint: colors.limeTint, title: '৩ দিনের প্ল্যান', ask: 'এই মাসে ৩ দিনের একটা ট্রিপ প্ল্যান করে দাও' },
  { icon: CloudSun, tint: colors.infoTint, title: 'আবহাওয়া', ask: 'এই সপ্তাহে কক্সবাজারের আবহাওয়া কেমন?' },
  { icon: Backpack, tint: colors.warnTint, title: 'কী নিয়ে যাব', ask: 'পাহাড়ে যেতে কী কী নিয়ে যাব?' },
  { icon: TreePine, tint: colors.okTint, title: 'নিরিবিলি জায়গা', ask: 'ভিড় কম কোথায় যাব?' },
]));

export default function Assistant() {
  const { t, lang } = useT();
  const insets = useSafeAreaInsets();
  const session = useSession();
  const { place } = useLocalSearchParams<{ place?: string }>();
  const history = useAssistantHistory();
  const ask = useAskAssistant();
  const [text, setText] = useState('');
  const [error, setError] = useState<AskError | null>(null);
  const [lastQ, setLastQ] = useState('');
  const scroll = useRef<ScrollViewInstance>(null);
  const input = useRef<TextInputInstance>(null);

  const messages = history.data ?? [];
  const last = messages[messages.length - 1];
  const suggestions = last?.role === 'assistant' && last.suggestions?.length ? last.suggestions : messages.length ? [] : STARTERS.map(t);

  useEffect(() => {
    const id = setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 80);
    return () => clearTimeout(id);
  }, [messages.length, ask.isPending]);

  const send = (q: string) => {
    const message = q.trim();
    if (!message || ask.isPending) return;
    if (!session) return router.push('/sign-in');
    setText('');
    setError(null);
    setLastQ(message);
    ask.mutate({ message, lang, destinationSlug: place }, { onError: (e) => setError(e.message as AskError) });
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.paper }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {/* Header */}
      <View style={{ paddingTop: insets.top + 10, paddingHorizontal: 20, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          accessibilityRole="button"
          accessibilityLabel={t('ফিরে যান')}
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
          <BackIcon size={22} color={colors.text} strokeWidth={2.1} />
        </Pressable>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Txt size={19} weight={700} align="center">
            {t('ট্রাভেল অ্যাসিস্ট্যান্ট')}
          </Txt>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: ask.isPending ? colors.warn : '#2BA35A' }} />
            <Txt size={13} color={colors.text3}>
              {ask.isPending ? t('ভাবছে…') : t('অনলাইন · লাইভ আবহাওয়া ও তথ্য দেখে উত্তর দেয়')}
            </Txt>
          </View>
        </View>
        <View style={{ width: 48 }} />
      </View>

      <ScrollView ref={scroll} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 16, gap: 14 }} keyboardShouldPersistTaps="handled">
        {!session ? (
          <AssistantBubble>
            <Txt size={17}>{t('আসসালামু আলাইকুম! বাংলাদেশের যেকোনো ভ্রমণ প্রশ্ন করুন: কোথায় যাবেন, কী নিয়ে যাবেন, আবহাওয়া কেমন।')}</Txt>
            <Button3D label={t('সাইন ইন করুন')} height={46} depth={4} radius={14} fontSize={16} onPress={() => router.push('/sign-in')} />
          </AssistantBubble>
        ) : messages.length === 0 && !history.isLoading ? (
          <Welcome onAsk={send} />
        ) : null}

        {messages.map((m) => (m.role === 'user' ? <UserBubble key={m.id} text={m.content} /> : <Answer key={m.id} m={m} />))}

        {ask.isPending ? <Typing /> : null}

        {error ? (
          <AssistantBubble>
            <Txt size={16} color={colors.text2}>
              {t(
                error === 'quota'
                  ? 'আজকের প্রশ্নের সীমা শেষ। কাল আবার জিজ্ঞাসা করুন।'
                  : error === 'signin'
                    ? 'আবার সাইন ইন করুন।'
                    : 'এখন উত্তর দেওয়া যাচ্ছে না। একটু পরে আবার চেষ্টা করুন।',
              )}
            </Txt>
            {error === 'unavailable' && lastQ ? (
              <Button3D label={t('আবার চেষ্টা করুন')} height={44} depth={4} radius={14} fontSize={15.5} tone="white" onPress={() => send(lastQ)} />
            ) : null}
          </AssistantBubble>
        ) : null}
      </ScrollView>

      {/* Suggestions + composer */}
      <View style={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 12, paddingTop: 6, gap: 10 }}>
        {suggestions.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} keyboardShouldPersistTaps="handled">
            {suggestions.map((s) => (
              <Pressable
                key={s}
                onPress={() => send(s)}
                accessibilityRole="button"
                style={({ pressed }) => ({
                  height: 44,
                  paddingHorizontal: 16,
                  borderRadius: 14,
                  backgroundColor: colors.surface,
                  borderWidth: 2,
                  borderColor: colors.border,
                  justifyContent: 'center',
                  transform: [{ scale: pressed ? 0.96 : 1 }],
                })}
              >
                <Txt size={15.5} weight={600} numberOfLines={1}>
                  {s}
                </Txt>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}
        <View
          style={{
            height: 62,
            borderRadius: 22,
            backgroundColor: colors.surface,
            borderWidth: 2,
            borderColor: colors.outline,
            borderBottomWidth: 5,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            paddingLeft: 18,
            paddingRight: 6,
          }}
        >
          <TextInput
            ref={input}
            value={text}
            onChangeText={setText}
            placeholder={t('যেকোনো প্রশ্ন করুন')}
            placeholderTextColor={colors.text3}
            returnKeyType="send"
            onSubmitEditing={() => send(text)}
            maxLength={1000}
            style={{ flex: 1, fontSize: 17, fontFamily: uiFont(lang, 500), color: colors.text, paddingVertical: 0 }}
            accessibilityLabel={t('যেকোনো প্রশ্ন করুন')}
          />
          {/* Voice: the phone keyboard's own dictation mic does speech-to-text. */}
          <Pressable onPress={() => input.current?.focus()} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('ভয়েস সার্চ')}>
            <MicIcon size={22} color={colors.text} strokeWidth={2.2} />
          </Pressable>
          <Raised
            face={colors.ink}
            base="#000000"
            depth={0}
            radius={15}
            onPress={() => send(text)}
            disabled={!text.trim() || ask.isPending}
            label={t('পাঠান')}
            faceStyle={{ width: 46, height: 46, alignItems: 'center', justifyContent: 'center' }}
          >
            <SendIcon size={20} color={colors.lime} strokeWidth={2.3} />
          </Raised>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

function UserBubble({ text }: { text: string }) {
  return (
    <View
      style={{
        alignSelf: 'flex-end',
        maxWidth: '82%',
        backgroundColor: colors.ink,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        borderBottomRightRadius: 6,
        borderBottomLeftRadius: 24,
        paddingVertical: 14,
        paddingHorizontal: 16,
      }}
    >
      <Txt size={17} color={colors.white}>
        {text}
      </Txt>
    </View>
  );
}

function AssistantBubble({ children, padded = true, wide }: { children: React.ReactNode; padded?: boolean; wide?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
      <View style={{ width: 38, height: 38, borderRadius: 13, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' }}>
        <NavExploreIcon size={20} color={colors.ink} strokeWidth={2.3} />
      </View>
      <View
        style={{
          flexShrink: 1,
          flexGrow: wide ? 1 : 0,
          maxWidth: wide ? undefined : 320,
          backgroundColor: colors.surface,
          borderWidth: 2,
          borderColor: colors.border,
          borderBottomWidth: 5,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          borderBottomRightRadius: 24,
          borderBottomLeftRadius: 6,
          padding: padded ? 16 : 0,
          gap: 12,
        }}
      >
        {children}
      </View>
    </View>
  );
}

function Answer({ m }: { m: ChatMessage }) {
  const { t, lang, n } = useT();
  const add = useAddToPacking();
  const [added, setAdded] = useState<number | null>(null);
  const [noTrip, setNoTrip] = useState(false);
  const tripTitle = add.trip?.title ?? t('ট্রিপ');
  return (
    <AssistantBubble wide={!!m.places?.length}>
      <Markdown text={m.content} />
      {m.places?.length ? <PlacesCard slugs={m.places} /> : null}
      {m.checklist?.length ? (
        <>
          <View style={{ gap: 8 }}>
            {m.checklist.map((c) => (
              <View key={c} style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                <View style={{ width: 26, height: 26, borderRadius: 8, backgroundColor: colors.limeTint, alignItems: 'center', justifyContent: 'center' }}>
                  <CheckIcon size={16} color={colors.text} strokeWidth={3} />
                </View>
                <Txt size={16} style={{ flexShrink: 1 }}>
                  {c}
                </Txt>
              </View>
            ))}
          </View>
          {added !== null ? (
            <Txt size={15} weight={600} color={colors.teal}>
              {lang === 'bn' ? `${tripTitle}: ${n(added)}টি যোগ হয়েছে` : `Added ${added} to ${tripTitle}`}
            </Txt>
          ) : noTrip ? (
            <Pressable onPress={() => router.push('/plan/new')} accessibilityRole="button">
              <Txt size={15} weight={600} color={colors.teal}>
                {t('আগে একটি ট্রিপ তৈরি করুন')} →
              </Txt>
            </Pressable>
          ) : (
            <Button3D
              label={add.isPending ? t('যোগ হচ্ছে…') : t('চেকলিস্টে যোগ করুন')}
              icon={PlusIcon}
              height={46}
              depth={4}
              radius={14}
              fontSize={16}
              disabled={add.isPending}
              onPress={() => {
                if (!add.trip) return setNoTrip(true);
                add.mutate(m.checklist!, { onSuccess: (count) => setAdded(count) });
              }}
            />
          )}
        </>
      ) : null}
    </AssistantBubble>
  );
}

function Typing() {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(v, { toValue: 1, duration: 1200, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [v]);
  return (
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
      <View style={{ width: 38, height: 38, borderRadius: 13, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' }}>
        <NavExploreIcon size={20} color={colors.ink} strokeWidth={2.3} />
      </View>
      <View
        style={{
          backgroundColor: colors.surface,
          borderWidth: 2,
          borderColor: colors.border,
          borderBottomWidth: 5,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          borderBottomRightRadius: 24,
          borderBottomLeftRadius: 6,
          paddingVertical: 18,
          paddingHorizontal: 20,
          flexDirection: 'row',
          gap: 6,
        }}
        accessibilityLabel="…"
      >
        {[0, 1, 2].map((i) => (
          <Animated.View
            key={i}
            style={{
              width: 10,
              height: 10,
              borderRadius: 5,
              backgroundColor: colors.ink,
              opacity: v.interpolate({
                inputRange: [0, 0.15 + i * 0.2, 0.35 + i * 0.2, 1],
                outputRange: [0.35, 0.35, 1, 0.35],
                extrapolate: 'clamp',
              }),
              transform: [
                {
                  translateY: v.interpolate({
                    inputRange: [0, 0.15 + i * 0.2, 0.35 + i * 0.2, 0.55 + i * 0.15, 1],
                    outputRange: [0, 0, -4, 0, 0],
                    extrapolate: 'clamp',
                  }),
                },
              ],
            }}
          />
        ))}
      </View>
    </View>
  );
}

function Welcome({ onAsk }: { onAsk: (q: string) => void }) {
  const { t } = useT();
  return (
    <View style={{ gap: 14 }}>
      <View style={{ backgroundColor: colors.ink, borderRadius: 28, padding: 20, gap: 8, borderBottomWidth: 6, borderBottomColor: '#000' }}>
        <View style={{ width: 52, height: 52, borderRadius: 18, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' }}>
          <NavExploreIcon size={26} color={colors.ink} strokeWidth={2.3} />
        </View>
        <Txt size={24} weight={800} color={colors.white}>
          {t('আসসালামু আলাইকুম!')}
        </Txt>
        <Txt size={16} color="#C9CBCF">
          {t('বাংলাদেশের যেকোনো ভ্রমণ প্রশ্ন করুন। প্ল্যান, আবহাওয়া, কী নিয়ে যাবেন, কোথায় ভিড় কম, সব বলে দেব, ম্যাপসহ।')}
        </Txt>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {IDEAS.map((i) => (
          <Pressable
            key={i.title}
            onPress={() => onAsk(t(i.ask))}
            accessibilityRole="button"
            style={({ pressed }) => ({
              flexBasis: '47%',
              flexGrow: 1,
              backgroundColor: colors.surface,
              borderRadius: 22,
              borderWidth: 2,
              borderColor: colors.border,
              borderBottomWidth: pressed ? 2 : 5,
              marginTop: pressed ? 3 : 0,
              padding: 14,
              gap: 6,
            })}
          >
            <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: i.tint, alignItems: 'center', justifyContent: 'center' }}>
              <i.icon size={21} color={colors.text} strokeWidth={2.1} />
            </View>
            <Txt size={16} weight={800}>
              {t(i.title)}
            </Txt>
            <Txt size={13.5} color={colors.text3} numberOfLines={2}>
              {t(i.ask)}
            </Txt>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/** The places an answer is about: a map with numbered pins and photo cards that open the place. */
function PlacesCard({ slugs }: { slugs: string[] }) {
  const { lang } = useT();
  const all = useDestinations().data?.items ?? [];
  const places = slugs.map((s) => all.find((d) => d.slug === s)).filter((d): d is Destination => !!d);
  if (!places.length) return null;
  const open = (slug: string) => router.push({ pathname: '/destination/[slug]', params: { slug } });
  return (
    <View style={{ gap: 10 }}>
      {mapConfigured ? (
        <TileMap
          height={170}
          radius={18}
          maxZoom={places.length === 1 ? 10 : 9}
          points={places.map((d, i) => ({ key: d.slug, lat: d.lat, lng: d.lng, label: lang === 'bn' ? toBanglaDigits(String(i + 1)) : String(i + 1), tone: i === 0 ? 'teal' : 'ink' }))}
          onPointPress={open}
        />
      ) : null}
      {places.map((d, i) => (
        <Pressable
          key={d.slug}
          onPress={() => open(d.slug)}
          accessibilityRole="button"
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            padding: 6,
            borderRadius: 18,
            backgroundColor: pressed ? colors.limeTint : colors.paper,
          })}
        >
          <Photo source={photoOf(d)} radius={14} style={{ width: 52, height: 52 }} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Txt size={15.5} weight={800} numberOfLines={1}>
              {`${lang === 'bn' ? toBanglaDigits(String(i + 1)) : i + 1}. ${d.name[lang]}`}
            </Txt>
            <Txt size={13} color={colors.text3} numberOfLines={1}>
              {[d.region?.[lang], d.short[lang]].filter(Boolean).join(' · ')}
            </Txt>
          </View>
          <ChevronRightIcon size={20} color={colors.text} strokeWidth={2.3} />
        </Pressable>
      ))}
    </View>
  );
}
