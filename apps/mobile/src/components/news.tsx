/**
 * Travel-news UI: red district zones for maps, stories as a 3D deck of notes with severity
 * ribbons, the launch pop-up for fresh serious alerts, and the place / Safety sections.
 */
import { router } from 'expo-router';
import { AlertTriangle, ArrowRight, ArrowUpRight, ChevronRight, Newspaper } from 'lucide-react-native';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Linking, Modal, Pressable, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, useAnimatedRef, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withRepeat, withTiming, ZoomIn, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import BD_DISTRICTS from '@/data/bd-districts.json';
import { DISTRICTS } from '@/data/districts';
import { timeAgo, useT, type Lang } from '@/i18n';
import { advice, districtRisk, headline, storiesFor, summary, useTravelNews, type NewsSeverity, type Story } from '@/services/news';
import { useIntroDone, useNewsSeen } from '@/store/news';
import { usePrefs } from '@/store/prefs';
import { colors, themed } from '@/theme/tokens';

import { Txt } from './Txt';
import { Framed } from './ui';

const SHAPES = BD_DISTRICTS as Record<string, number[][][]>;
const RED = '#E5333B';
const AMBER = '#F0A020';

export const districtName = (slug: string, lang: Lang) => DISTRICTS[slug]?.[lang] ?? slug;

// ── Map zones ─────────────────────────────────────────────────

/**
 * Underlay for MapCanvas: districts with current warnings glow red (alert) or
 * amber (warn), breathing slowly, with a crisp border. Drawn with margins so a
 * pan doesn't reveal a cut edge before the map settles.
 */
export function newsZones(risk: Map<string, NewsSeverity>, w: number, h: number) {
  if (!risk.size || !w || !h) return undefined;
  const zones = [...risk.entries()];
  return function zonesLayer(toXY: (lat: number, lng: number) => { x: number; y: number }) {
    return <Zones zones={zones} toXY={toXY} w={w} h={h} />;
  };
}

function Zones({ zones, toXY, w, h }: { zones: [string, NewsSeverity][]; toXY: (lat: number, lng: number) => { x: number; y: number }; w: number; h: number }) {
  const M = 800;
  const pulse = useSharedValue(0);
  useEffect(() => {
    pulse.set(withRepeat(withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [pulse]);
  const glow = useAnimatedStyle(() => ({ opacity: 0.28 + 0.34 * pulse.get() }));
  const paths = zones.map(([slug, sev]) => {
    const d = (SHAPES[slug] ?? [])
      .map((ring) =>
        ring
          .map(([lng, lat], i) => {
            const p = toXY(lat, lng);
            return `${i ? 'L' : 'M'}${(p.x + M).toFixed(1)} ${(p.y + M).toFixed(1)}`;
          })
          .join(' ') + 'Z',
      )
      .join(' ');
    return { slug, d, color: sev === 'alert' ? RED : AMBER };
  });
  const box = { position: 'absolute' as const, left: -M, top: -M, width: w + 2 * M, height: h + 2 * M };
  return (
    <>
      <Animated.View pointerEvents="none" style={[box, glow]}>
        <Svg width={w + 2 * M} height={h + 2 * M}>
          {paths.map((p) => (
            <Path key={p.slug} d={p.d} fill={p.color} />
          ))}
        </Svg>
      </Animated.View>
      <View pointerEvents="none" style={box}>
        <Svg width={w + 2 * M} height={h + 2 * M}>
          {paths.map((p) => (
            <Path key={p.slug} d={p.d} fill="none" stroke={p.color} strokeWidth={2.2} strokeDasharray="7 5" strokeLinejoin="round" />
          ))}
        </Svg>
      </View>
    </>
  );
}

/** Districts at risk right now, from the shared news query. */
export function useNewsRisk() {
  const q = useTravelNews();
  const risk = useMemo(() => districtRisk(q.data?.stories), [q.data]);
  return { ...q, risk };
}

// ── Story pieces ──────────────────────────────────────────────

const SEV = (s: NewsSeverity) =>
  s === 'alert'
    ? { bg: themed('#FBE1E2', '#3A1C20'), fg: themed('#B4262B', '#FF9EA1'), label: 'জরুরি সতর্কতা' }
    : s === 'warn'
      ? { bg: colors.warnTint, fg: colors.warnText, label: 'সতর্কতা' }
      : { bg: colors.infoTint, fg: themed('#1F5F8B', '#8CC8F0'), label: 'তথ্য' };

export function SeverityPill({ s }: { s: NewsSeverity }) {
  const { t } = useT();
  const c = SEV(s);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: c.bg, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3, alignSelf: 'flex-start' }}>
      {s === 'info' ? <Newspaper size={12} color={c.fg} strokeWidth={2.6} /> : <AlertTriangle size={12} color={c.fg} strokeWidth={2.6} />}
      <Txt size={12} weight={700} color={c.fg}>
        {t(c.label)}
      </Txt>
    </View>
  );
}

// ── Ribbon ────────────────────────────────────────────────────

/** Ribbon colours by severity: red urgent, amber warning, blue information, green all clear. */
export const RIBBON = {
  alert: { face: '#D9343C', fold: '#8E1C22' },
  warn: { face: '#E39A12', fold: '#8E5E05' },
  info: { face: '#2F7BC0', fold: '#1A4B78' },
  ok: { face: '#2E9E5B', fold: '#18603A' },
} as const;

/**
 * A ribbon hanging over the top edge of a card on its right, like a bookmark: it folds back
 * behind the edge and ends in a notched tail. The icon says what kind of news it marks.
 */
export function Ribbon({ tone, right = 22, icon: Icon = AlertTriangle }: { tone: keyof typeof RIBBON; right?: number; icon?: typeof AlertTriangle }) {
  const c = RIBBON[tone];
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: -7, right, width: 40, height: 64, zIndex: 5 }}>
      <Svg width={40} height={64} viewBox="0 0 40 64">
        {/* the fold, tucked behind the card's edge */}
        <Path d="M0 7 L7 0 L7 7 Z" fill={c.fold} />
        <Path d="M7 0 H40 V64 L23.5 53 L7 64 Z" fill={c.face} />
        <Path d="M7 0 H40 V5 H7 Z" fill="#000" opacity={0.12} />
        <Path d="M11 4 V58" stroke="#FFFFFF" strokeOpacity={0.28} strokeWidth={1} strokeDasharray="3 3" />
        <Path d="M36 4 V58" stroke="#FFFFFF" strokeOpacity={0.28} strokeWidth={1} strokeDasharray="3 3" />
      </Svg>
      <View style={{ position: 'absolute', left: 7, right: 0, top: 18, alignItems: 'center' }}>
        <Icon size={16} color="#FFFFFF" strokeWidth={2.6} />
      </View>
    </View>
  );
}

const ribbonOf = (s: NewsSeverity) => (s === 'alert' ? 'alert' : s === 'warn' ? 'warn' : 'info');

/** A district's own outline, faint, as the card's picture. */
function DistrictMark({ slugs, size = 130, color }: { slugs: string[]; size?: number; color: string }) {
  const rings = slugs.flatMap((sl) => SHAPES[sl] ?? []);
  if (!rings.length) return null;
  const xs = rings.flat().map((p) => p[0]);
  const ys = rings.flat().map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const k = (size - 8) / Math.max(x1 - x0, (y1 - y0) * 1.09, 1e-6);
  const d = rings.map((r) => r.map(([x, y], i) => `${i ? 'L' : 'M'}${(4 + (x - x0) * k).toFixed(1)} ${(4 + (y1 - y) * 1.09 * k).toFixed(1)}`).join(' ') + 'Z').join(' ');
  return (
    <Svg width={size} height={size} pointerEvents="none">
      <Path d={d} fill={color} fillOpacity={0.07} stroke={color} strokeOpacity={0.22} strokeWidth={1.5} strokeDasharray="4 3" strokeLinejoin="round" />
    </Svg>
  );
}

// ── Note cards and the deck ───────────────────────────────────

/**
 * One story as a note: grey where-and-when, a real headline, a short summary, the advice
 * underlined in lime, grey sources and a quiet "full story" link. A severity ribbon hangs on the
 * right; the district's outline sits faintly in the corner.
 */
export function NoteCard({ story, width, height }: { story: Story; width: number; height: number }) {
  const { t, lang } = useT();
  const where = story.districts.length ? story.districts.map((d) => districtName(d, lang)).join(', ') : t('দেশজুড়ে');
  const tip = advice(story, lang);
  const ribbon = ribbonOf(story.severity);
  return (
    <View style={{ width, height }}>
      <Framed radius={24} depth={5} style={{ flex: 1 }} faceStyle={{ flex: 1, padding: 18, paddingTop: 16 }}>
        <View style={{ position: 'absolute', right: -14, bottom: -10 }}>
          <DistrictMark slugs={story.districts} color={RIBBON[ribbon].face} />
        </View>
        <Txt size={12.5} color={colors.text3} numberOfLines={1} style={{ paddingRight: 52 }}>
          {`${where} · ${timeAgo(story.publishedAt, lang)}`}
        </Txt>
        <Txt size={20} weight={800} numberOfLines={3} style={{ marginTop: 6, paddingRight: 30, lineHeight: 27 }}>
          {headline(story, lang)}
        </Txt>
        <Txt size={13.5} color={colors.text2} numberOfLines={3} style={{ marginTop: 8, lineHeight: 20 }}>
          {summary(story, lang)}
        </Txt>
        {tip ? (
          <Txt size={13.5} weight={700} numberOfLines={2} style={{ marginTop: 10, lineHeight: 21 }}>
            <Txt size={13.5} weight={700} style={{ backgroundColor: colors.limeTint }}>
              {` ${tip} `}
            </Txt>
          </Txt>
        ) : null}
        <View style={{ flex: 1 }} />
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
          <Txt size={11.5} color={colors.text4} numberOfLines={2} style={{ flex: 1 }}>
            {story.sources.map((x) => x.name).join(' · ')}
          </Txt>
          <Pressable
            onPress={() => void Linking.openURL(story.sources[0].url)}
            accessibilityRole="link"
            hitSlop={10}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}
          >
            <Txt size={12.5} weight={800}>
              {t('পুরো খবর')}
            </Txt>
            <ArrowUpRight size={14} color={colors.text} strokeWidth={2.6} />
          </Pressable>
        </View>
      </Framed>
      <Ribbon tone={ribbon} icon={story.severity === 'info' ? Newspaper : AlertTriangle} />
    </View>
  );
}

function DeckItem({ i, x, step, children }: { i: number; x: SharedValue<number>; step: number; children: ReactNode }) {
  const style = useAnimatedStyle(() => {
    const d = (x.get() - i * step) / step;
    const c = Math.max(-1, Math.min(1, d));
    return {
      opacity: 1 - Math.min(0.45, Math.abs(d) * 0.45),
      transform: [{ perspective: 900 }, { rotateY: `${c * -16}deg` }, { scale: 1 - Math.abs(c) * 0.08 }, { translateY: Math.abs(c) * 10 }],
    };
  });
  return <Animated.View style={style}>{children}</Animated.View>;
}

/**
 * Stories as a deck of equal notes: swipe sideways, the neighbours turn away in 3D. The first
 * time, the deck nudges itself to show that it slides.
 */
export function StoryDeck({ stories, height = 340, onFocus, focus }: { stories: Story[]; height?: number; onFocus?: (s: Story, i: number) => void; focus?: number }) {
  const { t, n } = useT();
  const { width: W } = useWindowDimensions();
  const CW = Math.min(W - 64, 420);
  const GAP = 12;
  const step = CW + GAP;
  const side = (W - CW) / 2;
  const x = useSharedValue(0);
  const ref = useAnimatedRef<Animated.ScrollView>();
  const [at, setAt] = useState(0);
  const hinted = useNewsSeen((s) => s.deckHinted);
  const setHinted = useNewsSeen((s) => s.setDeckHinted);
  const [hint, setHint] = useState(false);
  const onScroll = useAnimatedScrollHandler((e) => {
    x.set(e.contentOffset.x);
  });

  // First time only: slide a little to the next note and back, with a quiet caption.
  useEffect(() => {
    if (hinted || stories.length < 2) return;
    const a = setTimeout(() => {
      setHint(true);
      ref.current?.scrollTo({ x: step * 0.42, animated: true });
    }, 1100);
    const b = setTimeout(() => ref.current?.scrollTo({ x: 0, animated: true }), 1750);
    const c = setTimeout(() => {
      setHint(false);
      setHinted();
    }, 3600);
    return () => [a, b, c].forEach(clearTimeout);
  }, [hinted, stories.length, step, ref, setHinted]);

  // Outside asks to show a story (e.g. a district tapped on the map).
  useEffect(() => {
    if (focus == null || focus < 0) return;
    ref.current?.scrollTo({ x: focus * step, animated: true });
  }, [focus, step, ref]);

  if (!stories.length) return null;
  return (
    <View style={{ gap: 10 }}>
      <Animated.ScrollView
        ref={ref}
        horizontal
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsHorizontalScrollIndicator={false}
        snapToInterval={step}
        decelerationRate="fast"
        contentContainerStyle={{ paddingHorizontal: side, gap: GAP, paddingTop: 10, paddingBottom: 6 }}
        onMomentumScrollEnd={(e) => {
          const i = Math.max(0, Math.min(stories.length - 1, Math.round(e.nativeEvent.contentOffset.x / step)));
          if (i !== at) {
            setAt(i);
            onFocus?.(stories[i], i);
          }
        }}
      >
        {stories.map((s, i) => (
          <DeckItem key={s.id} i={i} x={x} step={step}>
            <NoteCard story={s} width={CW} height={height} />
          </DeckItem>
        ))}
      </Animated.ScrollView>
      <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10, minHeight: 20 }}>
        {hint ? (
          <Animated.View entering={FadeIn.duration(250)} exiting={FadeOut.duration(250)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Txt size={13} weight={700} color={colors.text2}>
              {t('সোয়াইপ করে পরের খবর')}
            </Txt>
            <ArrowRight size={15} color={colors.text2} strokeWidth={2.6} />
          </Animated.View>
        ) : stories.length > 1 ? (
          <Txt font="label" size={12} color={colors.text3} style={{ letterSpacing: 1 }}>
            {`${n(at + 1)} / ${n(stories.length)}`}
          </Txt>
        ) : null}
      </View>
    </View>
  );
}

/** Honest footer: where the news comes from and that the summaries are AI-written. */
export function NewsCredit() {
  const { t } = useT();
  return (
    <Txt size={12} color={colors.text3}>
      {t('খবর আসে Bing News, প্রথম আলো, BBC বাংলা ও The Daily Star থেকে। AI খবর বাছাই ও সংক্ষেপ করে, তাই ভুল হতে পারে। যাওয়ার আগে মূল খবর আর স্থানীয় প্রশাসনের নির্দেশনা দেখে নিন।')}
    </Txt>
  );
}

function SectionTitle({ title, sub, onAll }: { title: string; sub?: string; onAll?: () => void }) {
  const { t } = useT();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 10, paddingHorizontal: 20 }}>
      <View style={{ flex: 1 }}>
        <Txt size={21} weight={700}>
          {title}
        </Txt>
        {sub ? (
          <Txt size={13} color={colors.text3}>
            {sub}
          </Txt>
        ) : null}
      </View>
      {onAll ? (
        <Pressable onPress={onAll} hitSlop={8} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 2, paddingBottom: 2 }}>
          <Txt size={14} weight={800}>
            {t('সব খবর')}
          </Txt>
          <ChevronRight size={16} color={colors.text} strokeWidth={2.6} />
        </Pressable>
      ) : null}
    </View>
  );
}

// ── Place page section ────────────────────────────────────────

/** Full-bleed (no side padding): the deck runs edge to edge. */
export function PlaceNews({ slug, districtSlug }: { slug: string; districtSlug: string | null }) {
  const { t, lang } = useT();
  const { data } = useTravelNews();
  const list = storiesFor(data?.stories, { slug, districtSlug }).slice(0, 6);
  if (!list.length) return null;
  return (
    <View style={{ gap: 6, marginHorizontal: -20 }}>
      <SectionTitle
        title={t('এই এলাকার সাম্প্রতিক খবর')}
        sub={districtSlug ? (lang === 'bn' ? `${districtName(districtSlug, lang)} জেলা` : `${districtName(districtSlug, lang)} district`) : undefined}
        onAll={() => router.push('/news')}
      />
      <StoryDeck stories={list} height={286} />
    </View>
  );
}

// ── Launch pop-up ─────────────────────────────────────────────

/**
 * After the launch film, fresh serious alerts (last 36 hours) the traveller hasn't seen yet
 * appear once, as a note with a red ribbon. No buttons-in-a-row: a quiet "later" and one way on.
 */
export function NewsAlertPopup() {
  const { t, lang } = useT();
  const introDone = useIntroDone((s) => s.done);
  const onboarded = usePrefs((s) => s.onboarded);
  const { seen, markSeen } = useNewsSeen();
  const { data } = useTravelNews();
  const [closed, setClosed] = useState(false);
  const fresh = (data?.stories ?? []).filter((s) => s.severity === 'alert' && (data?.fetchedAt ?? 0) - Date.parse(s.publishedAt) < 36 * 3_600_000 && !seen.includes(s.id)).slice(0, 3);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!introDone) return;
    const id = setTimeout(() => setReady(true), 900);
    return () => clearTimeout(id);
  }, [introDone]);

  if (!ready || !onboarded || closed || !fresh.length) return null;
  const close = (go?: boolean) => {
    markSeen(fresh.map((s) => s.id));
    setClosed(true);
    if (go) router.push('/news');
  };
  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => close()} statusBarTranslucent>
      <Pressable onPress={() => close()} style={{ flex: 1, backgroundColor: 'rgba(8,10,12,0.55)', justifyContent: 'center', padding: 22 }}>
        <Animated.View entering={ZoomIn.duration(420).springify().damping(15)}>
          <Pressable onPress={() => {}} style={{ paddingTop: 7 }}>
            <Framed radius={28} depth={6} face={colors.paper} faceStyle={{ paddingHorizontal: 22, paddingTop: 22, paddingBottom: 14 }}>
              <View style={{ position: 'absolute', right: -16, bottom: -16 }}>
                <DistrictMark slugs={[...new Set(fresh.flatMap((s) => s.districts))]} size={170} color={RIBBON.alert.face} />
              </View>
              <Txt size={12.5} weight={600} color={colors.text3} style={{ letterSpacing: lang === 'en' ? 1.4 : 0 }}>
                {t('ভ্রমণ সতর্কতা').toUpperCase()}
              </Txt>
              <Txt size={27} weight={800} style={{ marginTop: 2, paddingRight: 56, lineHeight: 34 }}>
                {t('যাওয়ার আগে জেনে নিন')}
              </Txt>
              <View style={{ marginTop: 12 }}>
                {fresh.map((s, i) => (
                  <View key={s.id} style={{ paddingVertical: 12, borderTopWidth: i ? 1.5 : 0, borderStyle: 'dashed', borderColor: colors.borderStrong, gap: 3 }}>
                    <Txt size={12.5} color={colors.text3}>
                      {`${s.districts.length ? s.districts.map((d) => districtName(d, lang)).join(', ') : t('দেশজুড়ে')} · ${timeAgo(s.publishedAt, lang)}`}
                    </Txt>
                    <Txt size={16.5} weight={800} style={{ lineHeight: 23 }}>
                      {headline(s, lang)}
                    </Txt>
                    {advice(s, lang) ? (
                      <Txt size={13.5} color={colors.text2}>
                        {advice(s, lang)}
                      </Txt>
                    ) : null}
                  </View>
                ))}
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6, paddingTop: 12, borderTopWidth: 2, borderColor: colors.border }}>
                <Pressable onPress={() => close()} hitSlop={12} accessibilityRole="button">
                  <Txt size={15} weight={600} color={colors.text3}>
                    {t('পরে দেখব')}
                  </Txt>
                </Pressable>
                <Pressable onPress={() => close(true)} hitSlop={12} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Txt size={16} weight={800}>
                    <Txt size={16} weight={800} style={{ backgroundColor: colors.limeTint }}>
                      {` ${t('সব খবর ও ম্যাপ')} `}
                    </Txt>
                  </Txt>
                  <ArrowRight size={18} color={colors.text} strokeWidth={2.6} />
                </Pressable>
              </View>
            </Framed>
            <Ribbon tone="alert" right={26} />
          </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

/** Small banner: how many districts have warnings; tap for the news page. */
export function NewsBanner() {
  const { t, n } = useT();
  const { risk } = useNewsRisk();
  const alerts = [...risk.values()].filter((v) => v === 'alert').length;
  if (!risk.size) return null;
  return (
    <Pressable
      onPress={() => router.push('/news')}
      accessibilityRole="button"
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        alignSelf: 'flex-start',
        backgroundColor: alerts ? RED : AMBER,
        borderRadius: 16,
        paddingHorizontal: 12,
        paddingVertical: 8,
        transform: [{ scale: pressed ? 0.97 : 1 }],
      })}
    >
      <AlertTriangle size={16} color="#FFFFFF" strokeWidth={2.6} />
      <Txt size={13.5} weight={800} color="#FFFFFF">
        {`${n(risk.size)}${t('টি জেলায় সতর্কতা')}`}
      </Txt>
      <ChevronRight size={16} color="#FFFFFF" strokeWidth={2.6} />
    </Pressable>
  );
}

/** Safety tab: the deck, with the chosen place's stories first. Full-bleed like the place page. */
export function NewsDigest({ slug, districtSlug }: { slug?: string; districtSlug?: string | null }) {
  const { t } = useT();
  const { data, isLoading } = useTravelNews();
  const all = data?.stories ?? [];
  const here = slug ? storiesFor(all, { slug, districtSlug: districtSlug ?? null }) : [];
  const list = [...here, ...all.filter((s) => !here.includes(s))].slice(0, 8);
  return (
    <View style={{ gap: 6, marginHorizontal: -20 }}>
      <SectionTitle title={t('সাম্প্রতিক ভ্রমণ খবর')} onAll={() => router.push('/news')} />
      {isLoading ? (
        <Txt size={14} color={colors.text3} style={{ paddingHorizontal: 20 }}>
          {t('খবর আনা হচ্ছে…')}
        </Txt>
      ) : list.length ? (
        <StoryDeck stories={list} height={286} />
      ) : (
        <Txt size={14} color={colors.text3} style={{ paddingHorizontal: 20 }}>
          {t('এখন ভ্রমণে প্রভাব ফেলার মতো কোনো খবর নেই')}
        </Txt>
      )}
    </View>
  );
}
