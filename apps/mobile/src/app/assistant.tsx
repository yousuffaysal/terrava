/**
 * S13 Travel assistant, as in `TERRAVA App v3.dc.html`: ink question bubbles,
 * white answer bubbles with the lime compass avatar, a checklist that can be
 * added to the next trip's packing list, typing dots, suggestion chips and the
 * ink-bordered composer. Answers come from the `ai-assistant` Edge Function.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { Backpack, CloudSun, ExternalLink, Keyboard, Map as MapIcon, MessageSquareOff, ShieldAlert, SquarePen, TreePine, X } from 'lucide-react-native';
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import Svg, { Circle } from 'react-native-svg';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, TextInput, View, type ScrollViewInstance, type TextInputInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Photo } from '@/components/home';
import { BackIcon, CheckIcon, ChevronRightIcon, MicIcon, NavExploreIcon, PlusIcon, SendIcon } from '@/components/icons';
import { Markdown } from '@/components/Markdown';
import { TileMap, mapConfigured } from '@/components/TileMap';
import { Txt } from '@/components/Txt';
import { Robot } from '@/components/Robot';
import { Button3D, Framed, Raised } from '@/components/ui';
import { APP_CREATOR, APP_TEAM } from '@/config';
import { toBanglaDigits, useT } from '@/i18n';
import { RestrictedError, transcribe, useAddToPacking, useAskAssistant, useAssistantHistory, useAssistantLock, useNewChat, type AskError, type ChatEnd, type ChatMessage } from '@/services/assistant';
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
  const newChat = useNewChat();
  const lock = useAssistantLock();
  const [text, setText] = useState('');
  const [error, setError] = useState<AskError | null>(null);
  const [lastQ, setLastQ] = useState('');
  const [ended, setEnded] = useState<ChatEnd | null>(null);
  const [voice, setVoice] = useState(false);
  const scroll = useRef<ScrollViewInstance>(null);
  const input = useRef<TextInputInstance>(null);

  const messages = history.data ?? [];
  const last = messages[messages.length - 1];
  // A lock found on opening the chat counts as a closed chat.
  const shownEnd: ChatEnd | null = ended ?? (lock.data ? { kind: 'abusive', until: lock.data } : null);
  const closed = !!shownEnd;
  const suggestions = closed ? [] : last?.role === 'assistant' && last.suggestions?.length ? last.suggestions : messages.length ? [] : STARTERS.map(t);

  useEffect(() => {
    const id = setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 80);
    return () => clearTimeout(id);
  }, [messages.length, ask.isPending, closed]);

  const send = (q: string) => {
    const message = q.trim();
    if (!message || ask.isPending || closed) return;
    if (!session) return router.push('/sign-in');
    setText('');
    setError(null);
    setLastQ(message);
    ask.mutate(
      { message, lang, destinationSlug: place },
      {
        onSuccess: (d) => {
          if (d.ended === 'off_topic') setEnded({ kind: 'off_topic' });
          else if (d.ended === 'abusive') setEnded({ kind: 'abusive', until: d.until ?? null });
          if (d.ended) setVoice(false);
        },
        onError: (e) => {
          if (e instanceof RestrictedError) return setEnded({ kind: 'abusive', until: e.until });
          setError(e.message as AskError);
        },
      },
    );
  };

  const startOver = () => {
    if (!session) return;
    newChat.mutate(undefined, {
      onSuccess: () => {
        setEnded(null);
        setError(null);
        setText('');
        lock.refetch();
      },
    });
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.paper }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ChatHeader
        top={insets.top}
        status={ask.isPending ? t('ভাবছে…') : closed ? t('চ্যাট বন্ধ') : t('অনলাইন · লাইভ তথ্য দেখে উত্তর')}
        busy={ask.isPending}
        canReset={!!session && (messages.length > 0 || closed)}
        resetting={newChat.isPending}
        onReset={startOver}
      />

      <ScrollView ref={scroll} contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 18, paddingBottom: 16, gap: 14 }} keyboardShouldPersistTaps="handled">
        {!session ? (
          <AssistantBubble>
            <Txt size={17}>{t('আসসালামু আলাইকুম! বাংলাদেশের যেকোনো ভ্রমণ প্রশ্ন করুন: কোথায় যাবেন, কী নিয়ে যাবেন, আবহাওয়া কেমন।')}</Txt>
            <Button3D label={t('সাইন ইন করুন')} height={46} depth={4} radius={14} fontSize={16} onPress={() => router.push('/sign-in')} />
          </AssistantBubble>
        ) : messages.length === 0 && !history.isLoading && !closed ? (
          <Welcome onAsk={send} />
        ) : null}

        {messages.map((m) => (m.role === 'user' ? <UserBubble key={m.id} text={m.content} /> : <Answer key={m.id} m={m} />))}

        {ask.isPending ? <Typing /> : null}

        {shownEnd ? <ChatEnded end={shownEnd} busy={newChat.isPending} onNew={startOver} /> : null}

        {error && !closed ? (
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

      {/* Suggestions + composer (voice mode adds the mic panel; typing still works there) */}
      <View style={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 12, paddingTop: 6, gap: 10, opacity: closed ? 0.45 : 1 }} pointerEvents={closed ? 'none' : 'auto'}>
        {suggestions.length && !voice ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} keyboardShouldPersistTaps="handled">
            {suggestions.map((s) => (
              <Pressable
                key={s}
                onPress={() => send(s)}
                accessibilityRole="button"
                style={({ pressed }) => ({
                  height: 42,
                  paddingHorizontal: 15,
                  borderRadius: 21,
                  backgroundColor: pressed ? colors.limeTint : colors.surface,
                  borderWidth: 1.5,
                  borderColor: colors.border,
                  justifyContent: 'center',
                  transform: [{ scale: pressed ? 0.96 : 1 }],
                })}
              >
                <Txt size={15} weight={600} numberOfLines={1}>
                  {s}
                </Txt>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}
        {voice && session ? <VoicePanel onText={(said) => setText((prev) => (prev.trim() ? `${prev.trim()} ${said}` : said))} onClose={() => setVoice(false)} /> : null}
        <View
          style={{
            minHeight: 62,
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
            paddingVertical: 6,
          }}
        >
          <TextInput
            ref={input}
            value={text}
            onChangeText={setText}
            placeholder={voice ? t('বলুন বা লিখুন…') : t('যেকোনো প্রশ্ন করুন')}
            placeholderTextColor={colors.text3}
            returnKeyType="send"
            onSubmitEditing={() => send(text)}
            maxLength={1000}
            multiline={voice}
            blurOnSubmit
            style={{ flex: 1, fontSize: 17, fontFamily: uiFont(lang, 500), color: colors.text, paddingVertical: 0, maxHeight: 110 }}
            accessibilityLabel={t('যেকোনো প্রশ্ন করুন')}
          />
          <Pressable
            onPress={() => (session ? setVoice((v) => !v) : router.push('/sign-in'))}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={voice ? t('লিখে প্রশ্ন করুন') : t('ভয়েস মোড')}
            style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: voice ? colors.limeTint : 'transparent' }}
          >
            {voice ? <Keyboard size={21} color={colors.text} strokeWidth={2.1} /> : <MicIcon size={22} color={colors.text} strokeWidth={2.2} />}
          </Pressable>
          <Raised
            face={colors.ink}
            base="#000000"
            depth={0}
            radius={15}
            onPress={() => send(text)}
            disabled={!text.trim() || ask.isPending || closed}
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

/** Deep-green header: back, the robot with a live dot, title and status, and "new chat". */
function ChatHeader({ top, status, busy, canReset, resetting, onReset }: { top: number; status: string; busy: boolean; canReset: boolean; resetting: boolean; onReset: () => void }) {
  const { t } = useT();
  return (
    <View style={{ backgroundColor: colors.deepGreen, paddingTop: top + 8, paddingBottom: 16, paddingHorizontal: 16, borderBottomLeftRadius: 28, borderBottomRightRadius: 28, overflow: 'hidden' }}>
      <Svg width={260} height={160} style={{ position: 'absolute', right: -60, top: -30, opacity: 0.12 }} pointerEvents="none">
        <Circle cx={130} cy={80} r={78} stroke={colors.lime} strokeWidth={1} fill="none" />
        <Circle cx={130} cy={80} r={56} stroke={colors.lime} strokeWidth={1} fill="none" strokeDasharray="3 5" />
        <Circle cx={130} cy={80} r={34} stroke={colors.lime} strokeWidth={1} fill="none" />
      </Svg>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          accessibilityRole="button"
          accessibilityLabel={t('ফিরে যান')}
          hitSlop={6}
          style={({ pressed }) => ({ width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.94 : 1 }] })}
        >
          <BackIcon size={20} color="#fff" strokeWidth={2.2} />
        </Pressable>
        <View style={{ width: 50, height: 50, borderRadius: 25, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' }}>
          <Robot size={34} />
          <View style={{ position: 'absolute', right: 1, bottom: 1, width: 13, height: 13, borderRadius: 7, backgroundColor: busy ? colors.warn : '#2BD46A', borderWidth: 2.5, borderColor: colors.deepGreen }} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt size={19} weight={800} color="#fff" numberOfLines={1}>
            {t('ট্রাভেল অ্যাসিস্ট্যান্ট')}
          </Txt>
          <Txt size={12.5} color="rgba(255,255,255,0.72)" numberOfLines={1}>
            {status}
          </Txt>
        </View>
        <Pressable
          onPress={onReset}
          disabled={!canReset || resetting}
          accessibilityRole="button"
          accessibilityLabel={t('নতুন চ্যাট')}
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 13, borderRadius: 20, backgroundColor: colors.lime, opacity: canReset ? (pressed ? 0.85 : 1) : 0.45 })}
        >
          {resetting ? <ActivityIndicator size="small" color={colors.ink} /> : <SquarePen size={16} color={colors.ink} strokeWidth={2.4} />}
          <Txt size={13.5} weight={800} color={colors.ink}>
            {t('নতুন চ্যাট')}
          </Txt>
        </Pressable>
      </View>
    </View>
  );
}

/** Shown when the chat was closed: why, and the way back in. */
function ChatEnded({ end, busy, onNew }: { end: ChatEnd; busy: boolean; onNew: () => void }) {
  const { t, lang } = useT();
  const [now, setNow] = useState(() => Date.now());
  const until = end.kind === 'abusive' && end.until ? new Date(end.until).getTime() : 0;
  const waiting = until > now;
  useEffect(() => {
    if (!waiting) return;
    const id = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(id);
  }, [waiting]);
  const mins = Math.max(1, Math.ceil((until - now) / 60000));
  const abusive = end.kind === 'abusive';
  return (
    <Framed radius={24} outline={abusive ? '#B3261E' : colors.warn} depth={4} face={colors.surface} faceStyle={{ padding: 18, gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: abusive ? 'rgba(179,38,30,0.12)' : colors.warnTint, alignItems: 'center', justifyContent: 'center' }}>
          {abusive ? <ShieldAlert size={21} color="#B3261E" strokeWidth={2.2} /> : <MessageSquareOff size={20} color={colors.text} strokeWidth={2.2} />}
        </View>
        <Txt size={17.5} weight={800} style={{ flex: 1 }}>
          {abusive ? t('চ্যাট সীমিত করা হয়েছে') : t('চ্যাটটি বন্ধ হয়ে গেছে')}
        </Txt>
      </View>
      <Txt size={15} color={colors.text2}>
        {abusive
          ? t('অসম্মানজনক ভাষার কারণে এই চ্যাট শেষ করা হয়েছে। অনুগ্রহ করে সম্মান বজায় রেখে কথা বলুন।')
          : t('বারবার ভ্রমণের বাইরের প্রশ্ন করায় চ্যাটটি বন্ধ করা হয়েছে। আমি শুধু বাংলাদেশ ভ্রমণ নিয়ে সাহায্য করি।')}
      </Txt>
      {waiting ? (
        <Txt size={14.5} weight={700} color="#B3261E">
          {lang === 'bn' ? `${toBanglaDigits(String(mins))} মিনিট পর নতুন চ্যাট শুরু করতে পারবেন।` : `You can start a new chat in ${mins} min.`}
        </Txt>
      ) : (
        <Button3D label={busy ? t('শুরু হচ্ছে…') : t('নতুন চ্যাট শুরু করুন')} icon={SquarePen} height={46} depth={4} radius={14} fontSize={16} disabled={busy} onPress={onNew} />
      )}
    </Framed>
  );
}

/** Who is responsible for TERRAVA, with a link to his profile. */
function CreatorCard() {
  const { t, lang } = useT();
  return (
    <Pressable onPress={() => Linking.openURL(APP_CREATOR.url)} accessibilityRole="link" accessibilityLabel={APP_CREATOR.name}>
      {({ pressed }) => (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18, backgroundColor: pressed ? colors.limeTint : colors.paper, borderWidth: 1.5, borderColor: colors.border }}>
          <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: colors.deepGreen, alignItems: 'center', justifyContent: 'center' }}>
            <Txt size={16} weight={800} font="label" color={colors.lime}>
              YF
            </Txt>
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Txt size={16} weight={800} numberOfLines={1}>
              {lang === 'bn' ? APP_CREATOR.nameBn : APP_CREATOR.name}
            </Txt>
            <Txt size={12.5} color={colors.text3} numberOfLines={1}>
              {`${t('TERRAVA-র দায়িত্বে')} · ${APP_TEAM}`}
            </Txt>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, height: 32, borderRadius: 16, backgroundColor: colors.ink }}>
            <Txt size={12.5} weight={800} color={colors.lime}>
              {t('প্রোফাইল')}
            </Txt>
            <ExternalLink size={13} color={colors.lime} strokeWidth={2.4} />
          </View>
        </View>
      )}
    </Pressable>
  );
}

const MAX_VOICE_MS = 60_000;

/** Voice mode: tap the orb, speak, tap again; the words land in the box to edit or send. */
function VoicePanel({ onText, onClose }: { onText: (s: string) => void; onClose: () => void }) {
  const { t, lang } = useT();
  const recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true });
  const state = useAudioRecorderState(recorder, 100);
  const [phase, setPhase] = useState<'idle' | 'rec' | 'busy'>('idle');
  const [note, setNote] = useState<string | null>(null);
  const level = Math.max(0, Math.min(1, ((state.metering ?? -60) + 55) / 50));
  const [pulse] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(pulse, { toValue: phase === 'rec' ? level : 0, duration: 110, useNativeDriver: true }).start();
  }, [level, phase, pulse]);

  const limit = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (limit.current) clearTimeout(limit.current);
  }, []);

  const stop = async () => {
    if (limit.current) clearTimeout(limit.current);
    limit.current = null;
    setPhase('busy');
    try {
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      const uri = recorder.uri;
      if (!uri) throw new Error('none');
      const said = await transcribe(uri, lang);
      if (said) onText(said);
      else setNote(t('কিছু শোনা যায়নি। আবার বলুন।'));
    } catch (e) {
      setNote(t((e as Error).message === 'quota' ? 'আজকের ভয়েস সীমা শেষ। লিখে প্রশ্ন করুন।' : 'কথাটা লেখা গেল না। আবার চেষ্টা করুন।'));
    } finally {
      setPhase('idle');
    }
  };


  const start = async () => {
    setNote(null);
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) return setNote(t('মাইক্রোফোনের অনুমতি দিন (Settings)।'));
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setPhase('rec');
      // A question, not a speech: stop by itself after a minute.
      limit.current = setTimeout(() => void stop(), MAX_VOICE_MS);
    } catch {
      setNote(t('রেকর্ড শুরু করা গেল না।'));
    }
  };

  const secs = Math.floor(state.durationMillis / 1000);
  const clock = lang === 'bn' ? toBanglaDigits(`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`) : `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  const ring = (k: number) => ({
    position: 'absolute' as const,
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: colors.lime,
    opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0, 0.32 / k] }),
    transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1 + 0.45 * k] }) }],
  });

  return (
    <View style={{ borderRadius: 24, backgroundColor: colors.deepGreen, paddingVertical: 16, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 16 }}>
      <Pressable
        onPress={() => (phase === 'rec' ? stop() : phase === 'idle' ? start() : undefined)}
        accessibilityRole="button"
        accessibilityLabel={phase === 'rec' ? t('থামান') : t('বলুন')}
        style={{ width: 76, height: 76, alignItems: 'center', justifyContent: 'center' }}
      >
        <Animated.View style={ring(2)} />
        <Animated.View style={ring(1)} />
        <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: phase === 'rec' ? colors.lime : 'rgba(205,232,74,0.16)', borderWidth: 2, borderColor: colors.lime, alignItems: 'center', justifyContent: 'center' }}>
          {phase === 'busy' ? (
            <ActivityIndicator color={colors.lime} />
          ) : phase === 'rec' ? (
            <View style={{ width: 20, height: 20, borderRadius: 5, backgroundColor: colors.ink }} />
          ) : (
            <MicIcon size={28} color={colors.lime} strokeWidth={2.2} />
          )}
        </View>
      </Pressable>
      <View style={{ flex: 1, gap: 3 }}>
        <Txt size={16.5} weight={800} color="#fff">
          {phase === 'rec' ? t('শুনছি…') : phase === 'busy' ? t('লিখছি…') : t('ভয়েস মোড')}
        </Txt>
        <Txt size={13} color="rgba(255,255,255,0.72)">
          {note ?? (phase === 'rec' ? `${clock} · ${t('থামাতে আবার ট্যাপ করুন')}` : phase === 'busy' ? t('আপনার কথা লেখায় বদলাচ্ছে') : t('ট্যাপ করে বলুন; লেখাটা নিচের বক্সে আসবে, চাইলে বদলে পাঠান'))}
        </Txt>
      </View>
      <Pressable onPress={onClose} disabled={phase !== 'idle'} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('বন্ধ করুন')}>
        <X size={20} color="rgba(255,255,255,0.8)" strokeWidth={2.4} />
      </Pressable>
    </View>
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
      <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' }}>
        <Robot size={26} />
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
  const creator = m.content.includes(APP_CREATOR.url);
  const body = creator ? m.content.replace(APP_CREATOR.url, '').trim() : m.content;
  return (
    <AssistantBubble wide={!!m.places?.length || creator}>
      <Markdown text={body} />
      {creator ? <CreatorCard /> : null}
      {m.warning ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', paddingHorizontal: 11, paddingVertical: 6, borderRadius: 12, backgroundColor: colors.warnTint }}>
          <MessageSquareOff size={14} color={colors.text} strokeWidth={2.3} />
          <Txt size={12.5} weight={700}>
            {lang === 'bn'
              ? `ভ্রমণের বাইরের প্রশ্ন ${n(m.warning.strikes)}/${n(m.warning.limit)} · ${n(m.warning.limit)} বার হলে চ্যাট বন্ধ হবে`
              : `Off-topic ${m.warning.strikes}/${m.warning.limit} · the chat closes at ${m.warning.limit}`}
          </Txt>
        </View>
      ) : null}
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
      <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' }}>
        <Robot size={26} />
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
