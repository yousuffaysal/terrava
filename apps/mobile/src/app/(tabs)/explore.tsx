/**
 * S05 Explore, as in `TERRAVA App v3.dc.html`: search + filter button,
 * List / Map / By season, a real map with numbered pins linked to the rows.
 * Accepts params from Home: q, category, sort=near, season=1, gems=1.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, TextInput, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DestinationRow } from '@/components/DestinationRow';
import { CheckIcon, CloseIcon, FilterIcon, HillsIcon, HistoryIcon, IslandIcon, NatureIcon, PinIcon, SearchIcon, SeaIcon, TeaIcon } from '@/components/icons';
import { Reveal } from '@/components/Reveal';
import { Pad, TabScreen } from '@/components/Screen';
import { TileMap } from '@/components/TileMap';
import { Txt } from '@/components/Txt';
import { Button3D, Raised } from '@/components/ui';
import { useT } from '@/i18n';
import { placesNear, useArea, type Area } from '@/services/areaSearch';
import { distanceKm, isInSeason, useDestinations, type Destination } from '@/services/destinations';
import { useMyLocation } from '@/services/location';
import { searchDestinations } from '@/services/search';
import { uiFont } from '@/theme/fonts';
import { colors, themed, live } from '@/theme/tokens';

type Mode = 'list' | 'map' | 'season';

const CATEGORIES = live(() => [
  { key: 'hills', label: 'পাহাড়', tint: themed('#EAF5C3', '#25331A'), icon: HillsIcon },
  { key: 'sea', label: 'সমুদ্র', tint: themed('#DCEEFA', '#10283A'), icon: SeaIcon },
  { key: 'nature', label: 'প্রকৃতি', tint: themed('#DDF2E3', '#11301F'), icon: NatureIcon },
  { key: 'history', label: 'ইতিহাস', tint: themed('#F6E7CF', '#33280F'), icon: HistoryIcon },
  { key: 'tea', label: 'চা-বাগান', tint: themed('#EAF5C3', '#25331A'), icon: TeaIcon },
  { key: 'islands', label: 'দ্বীপ', tint: themed('#DCEEFA', '#10283A'), icon: IslandIcon },
] as const);

type Params = { q?: string; category?: string; sort?: string; season?: string; gems?: string; at?: string };

const PAGE = 30;

export default function Explore() {
  const { t, n, lang } = useT();
  const params = useLocalSearchParams<Params>();
  const { data } = useDestinations();
  const loc = useMyLocation();
  const startMode = (p: Params): Mode => (p.season === '1' ? 'season' : p.sort === 'near' || p.q || p.category ? 'list' : 'map');
  const [query, setQuery] = useState(params.q ?? '');
  const [category, setCategory] = useState<string | null>(params.category ?? null);
  const [gemsOnly, setGemsOnly] = useState(params.gems === '1');
  const [mode, setMode] = useState<Mode>(startMode(params));
  const insets = useSafeAreaInsets();
  const { height: screenH } = useWindowDimensions();
  const mapH = Math.round(Math.min(screenH * 0.66, 600));
  // Measured height of the header floating over the map (pins are fitted below it).
  const [headerH, setHeaderH] = useState(260);
  const [focused, setFocused] = useState<string | null>(null);
  const [sheet, setSheet] = useState(0); // >0 = open; bumping it remounts the sheet with current filters
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [shown, setShown] = useState(PAGE);

  // Home links set the starting filters; follow them when they change.
  const paramKey = [params.q, params.category, params.gems, params.season, params.sort, params.at].join('|');
  const [seenKey, setSeenKey] = useState(paramKey);
  if (seenKey !== paramKey) {
    setSeenKey(paramKey);
    setQuery(params.q ?? '');
    setCategory(params.category ?? null);
    setGemsOnly(params.gems === '1');
    setMode(startMode(params));
    setShown(PAGE);
  }

  const results = useMemo(() => {
    const items = (data?.items ?? []).filter((d) => {
      if (category && !d.categories.includes(category)) return false;
      if (gemsOnly && !d.hiddenGem) return false;
      if (mode === 'season' && !isInSeason(d)) return false;
      return true;
    });
    // A search ranks by how well names match; otherwise nearest first.
    return searchDestinations(items, query) ?? items.sort((a, b) => distanceKm(loc.coords, a) - distanceKm(loc.coords, b));
  }, [data, query, category, gemsOnly, mode, loc.coords]);
  // Area search: a district / upazila / village name lists the places around it.
  const [areaQ, setAreaQ] = useState(query);
  useEffect(() => {
    const id = setTimeout(() => setAreaQ(query), 450);
    return () => clearTimeout(id);
  }, [query]);
  const area = useArea(areaQ, lang).data ?? null;
  const near = useMemo(() => {
    if (!area || !query.trim()) return [];
    const nameHits = new Set(results.slice(0, 3).map((d) => d.slug));
    const pool = (data?.items ?? []).filter((d) => (!category || d.categories.includes(category)) && (!gemsOnly || d.hiddenGem));
    return placesNear(area, pool).filter((x) => !nameHits.has(x.d.slug));
  }, [area, query, results, data, category, gemsOnly]);
  // An exact place name wins; otherwise the area's surroundings lead.
  const strongName = results.length > 0 && results.length <= 3;
  const onQuery = (v: string) => {
    setQuery(v);
    setShown(PAGE);
  };

  const active = (category ? 1 : 0) + (gemsOnly ? 1 : 0);
  const mapped = results.slice(0, 9);

  const header = (
    <>
      <Txt size={34} weight={700}>
        {t('এক্সপ্লোর')}
      </Txt>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View
          style={{
            flex: 1,
            height: 58,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            paddingHorizontal: 16,
            backgroundColor: colors.surface,
            borderRadius: 20,
            borderWidth: 2,
            borderBottomWidth: 5,
            borderColor: colors.outline,
          }}
        >
          <SearchIcon size={22} color={colors.text} strokeWidth={2.3} />
          <TextInput
            value={query}
            onChangeText={onQuery}
            placeholder={t('জায়গা, জেলা, উপজেলা বা গ্রাম')}
            placeholderTextColor={colors.text3}
            returnKeyType="search"
            style={{ flex: 1, fontSize: 17, fontFamily: uiFont(lang, 600), color: colors.text, paddingVertical: 0 }}
            accessibilityLabel={t('গন্তব্য খুঁজুন')}
          />
          {query ? (
            <Pressable onPress={() => onQuery('')} hitSlop={12} accessibilityRole="button" accessibilityLabel={t('মুছুন')}>
              <CloseIcon size={18} color={colors.text3} strokeWidth={2.4} />
            </Pressable>
          ) : null}
        </View>
        <Raised
          face={colors.ink}
          base="#000000"
          depth={5}
          radius={20}
          onPress={() => {
            setSheet((k) => k + 1);
            setFiltersOpen(true);
          }}
          label={t('ফিল্টার')}
          faceStyle={{ width: 58, height: 53, alignItems: 'center', justifyContent: 'center' }}
        >
          <FilterIcon size={22} color={colors.lime} strokeWidth={2.4} />
          {active ? (
            <View
              style={{
                position: 'absolute',
                top: -4,
                right: -4,
                minWidth: 20,
                height: 20,
                borderRadius: 10,
                backgroundColor: colors.lime,
                borderWidth: 2,
                borderColor: colors.paper,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Txt color={colors.ink} size={11} weight={700} style={{ lineHeight: 14 }}>
                {n(active)}
              </Txt>
            </View>
          ) : null}
        </Raised>
      </View>

      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Segment label={t('তালিকা')} active={mode === 'list'} onPress={() => setMode('list')} />
        <Segment label={t('মানচিত্র')} active={mode === 'map'} onPress={() => setMode('map')} />
        <Segment label={t('ঋতু অনুযায়ী')} active={mode === 'season'} onPress={() => setMode('season')} />
      </View>

      {category || gemsOnly ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {category ? <ActiveFilter label={t(CATEGORIES.find((c) => c.key === category)?.label ?? category)} onClear={() => setCategory(null)} /> : null}
          {gemsOnly ? <ActiveFilter label={t('লুকানো রত্ন')} onClear={() => setGemsOnly(false)} /> : null}
        </View>
      ) : null}
    </>
  );

  return (
    <TabScreen gap={16} padTop={mode !== 'map'}>
      {mode === 'map' ? (
        // Map mode: the map is the page's backdrop, edge to edge, with the header floating over it
        // and a soft fade into the page below (no box).
        <View style={{ height: mapH, marginBottom: -36 }}>
          <TileMap
            height={mapH}
            radius={0}
            insetTop={headerH}
            attribution={false}
            points={mapped.map((d, i) => ({ key: d.slug, lat: d.lat, lng: d.lng, label: n(i + 1), tone: focused === d.slug || (!focused && i === 0) ? 'teal' : 'ink' }))}
            onPointPress={(slug) => setFocused(slug === focused ? null : slug)}
          />
          <Svg pointerEvents="none" width="100%" height={mapH} style={{ position: 'absolute', left: 0, top: 0 }} preserveAspectRatio="none" viewBox={`0 0 10 ${mapH}`}>
            <Defs>
              <LinearGradient id="exploreFade" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={colors.paper} stopOpacity={0.94} />
                <Stop offset={String((headerH * 0.55) / mapH)} stopColor={colors.paper} stopOpacity={0.7} />
                <Stop offset={String((headerH + 10) / mapH)} stopColor={colors.paper} stopOpacity={0} />
                <Stop offset="0.8" stopColor={colors.paper} stopOpacity={0} />
                <Stop offset="1" stopColor={colors.paper} stopOpacity={1} />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="10" height={mapH} fill="url(#exploreFade)" />
          </Svg>
          <Txt size={9} font="label" color={colors.text3} style={{ position: 'absolute', right: 14, bottom: 44 }}>
            © MapTiler © OpenStreetMap
          </Txt>
          <View
            onLayout={(e) => setHeaderH(Math.round(e.nativeEvent.layout.height + e.nativeEvent.layout.y))}
            style={{ position: 'absolute', left: 0, right: 0, top: insets.top + 16 }}
          >
            <Pad gap={16}>{header}</Pad>
          </View>
        </View>
      ) : null}
      <Pad gap={16}>
        {mode !== 'map' ? header : null}

        {mode === 'season' ? (
          <Txt size={15} color={colors.text2}>
            {t('এই সময়ে যাওয়ার সেরা জায়গা')}
          </Txt>
        ) : null}
      </Pad>

      {area && near.length ? (
        <Pad gap={12}>
          <AreaCard area={area} near={near} />
          {(strongName ? near.slice(0, 4) : near).map(({ d }, i) => (
            <Reveal key={`near-${d.slug}`} delay={Math.min(i, 3) * 60}>
              <DestinationRow d={d} index={i < 9 ? i : undefined} from={{ lat: area.lat, lng: area.lng, name: area.name }} />
            </Reveal>
          ))}
          {results.length ? (
            <Txt size={17} weight={800} style={{ marginTop: 6 }}>
              {t('নামের সাথে মিলেছে')}
            </Txt>
          ) : null}
        </Pad>
      ) : null}

      <Pad gap={12}>
        {results.length === 0 && near.length ? null : results.length === 0 ? (
          <View style={{ padding: 24, borderRadius: 24, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, alignItems: 'center', gap: 6 }}>
            <Txt size={17} weight={700}>
              {t('কিছু পাওয়া যায়নি')}
            </Txt>
            <Txt size={15} color={colors.text2} align="center">
              {t('অন্য নাম বা ক্যাটাগরি দিয়ে খুঁজুন')}
            </Txt>
          </View>
        ) : (
          results.slice(0, shown).map((d, i) => (
            <Reveal key={d.slug} delay={Math.min(i % PAGE, 3) * 60}>
              <DestinationRow d={d} index={mode === 'map' && i < mapped.length ? i : undefined} highlight={focused === d.slug} />
            </Reveal>
          ))
        )}
        {results.length > shown ? (
          <Button3D
            label={lang === 'bn' ? `আরও দেখুন (${n(results.length - shown)})` : `Show more (${results.length - shown})`}
            onPress={() => setShown((v) => v + PAGE)}
            tone="white"
          />
        ) : null}
      </Pad>

      <FilterSheet
        key={sheet}
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        category={category}
        gemsOnly={gemsOnly}
        count={(c, g) => (data?.items ?? []).filter((d) => (!c || d.categories.includes(c)) && (!g || d.hiddenGem) && (mode !== 'season' || isInSeason(d))).length}
        onApply={(c, g) => {
          setCategory(c);
          setGemsOnly(g);
          setFiltersOpen(false);
        }}
      />
    </TabScreen>
  );
}

function Segment({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  if (active) {
    return (
      <Raised
        face={colors.teal}
        base={colors.deepGreen}
        depth={3}
        radius={14}
        onPress={onPress}
        label={label}
        faceStyle={{ height: 44, paddingHorizontal: 14, justifyContent: 'center' }}
      >
        <Txt size={16} weight={600} color={colors.limeBright} numberOfLines={1}>
          {label}
        </Txt>
      </Raised>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: false }}
      style={({ pressed }) => ({
        height: 44,
        paddingHorizontal: 14,
        justifyContent: 'center',
        borderRadius: 14,
        backgroundColor: colors.surface,
        borderWidth: 2,
        borderColor: colors.border,
        transform: [{ scale: pressed ? 0.96 : 1 }],
      })}
    >
      <Txt size={16} weight={600} numberOfLines={1}>
        {label}
      </Txt>
    </Pressable>
  );
}

function ActiveFilter({ label, onClear }: { label: string; onClear: () => void }) {
  const { t } = useT();
  return (
    <Pressable
      onPress={onClear}
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${t('মুছুন')}`}
      style={{ height: 36, paddingLeft: 14, paddingRight: 10, borderRadius: 18, backgroundColor: colors.limeTint, flexDirection: 'row', alignItems: 'center', gap: 6 }}
    >
      <Txt size={15} weight={600}>
        {label}
      </Txt>
      <CloseIcon size={16} color={colors.text} strokeWidth={2.4} />
    </Pressable>
  );
}

function FilterSheet({
  open,
  onClose,
  category,
  gemsOnly,
  count,
  onApply,
}: {
  open: boolean;
  onClose: () => void;
  category: string | null;
  gemsOnly: boolean;
  count: (category: string | null, gems: boolean) => number;
  onApply: (category: string | null, gems: boolean) => void;
}) {
  const { t, n, lang } = useT();
  const insets = useSafeAreaInsets();
  const [c, setC] = useState(category);
  const [g, setG] = useState(gemsOnly);
  const total = count(c, g);

  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(20,21,24,0.4)' }} accessibilityLabel={t('বন্ধ করুন')} />
      <View
        style={{
          backgroundColor: colors.paper,
          borderTopLeftRadius: 32,
          borderTopRightRadius: 32,
          paddingTop: 10,
          paddingHorizontal: 20,
          paddingBottom: insets.bottom + 16,
          gap: 18,
        }}
      >
        <View style={{ alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: themed('#D3D0C6', '#2C4740') }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Txt size={23} weight={700}>
            {t('ফিল্টার')}
          </Txt>
          <Pressable
            onPress={() => {
              setC(null);
              setG(false);
            }}
            hitSlop={10}
            accessibilityRole="button"
          >
            <View style={{ borderBottomWidth: 2.5, borderBottomColor: colors.lime }}>
              <Txt size={15} weight={600}>
                {t('সব মুছুন')}
              </Txt>
            </View>
          </Pressable>
        </View>
        <Txt size={16} weight={700}>
          {t('ক্যাটাগরি')}
        </Txt>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }} style={{ marginHorizontal: -20 }}>
          <View style={{ width: 10 }} />
          {CATEGORIES.map((x) => {
            const on = c === x.key;
            const I = x.icon;
            return (
              <Pressable
                key={x.key}
                onPress={() => setC(on ? null : x.key)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                style={{ width: 78, alignItems: 'center', gap: 8 }}
              >
                <View
                  style={{
                    width: 72,
                    height: 72,
                    borderRadius: 24,
                    backgroundColor: on ? themed('#EEF7C9', '#2A3A1C') : x.tint,
                    borderWidth: on ? 2 : 0,
                    borderColor: colors.limeDark,
                    borderBottomWidth: on ? 5 : 5,
                    borderBottomColor: on ? colors.limeDark : 'rgba(20,21,24,0.08)',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <I size={30} color={colors.text} strokeWidth={2} />
                  {on ? (
                    <View
                      style={{
                        position: 'absolute',
                        top: -6,
                        right: -6,
                        width: 22,
                        height: 22,
                        borderRadius: 11,
                        backgroundColor: colors.ink,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <CheckIcon size={14} color={colors.lime} strokeWidth={3} />
                    </View>
                  ) : null}
                </View>
                <Txt size={15} weight={600} numberOfLines={1}>
                  {t(x.label)}
                </Txt>
              </Pressable>
            );
          })}
          <View style={{ width: 10 }} />
        </ScrollView>
        <Pressable
          onPress={() => setG(!g)}
          accessibilityRole="switch"
          accessibilityState={{ checked: g }}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: 20, borderWidth: 2, borderColor: colors.border, padding: 14 }}
        >
          <View style={{ flex: 1 }}>
            <Txt size={17} weight={700}>
              {t('লুকানো রত্ন')}
            </Txt>
            <Txt size={14.5} color={colors.text2}>
              {t('কম ভিড়, বেশি সৌন্দর্য')}
            </Txt>
          </View>
          <View style={{ width: 52, height: 32, borderRadius: 16, padding: 3, backgroundColor: g ? colors.teal : themed('#D3D0C6', '#2C4740'), alignItems: g ? 'flex-end' : 'flex-start' }}>
            <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: g ? colors.limeBright : colors.surface }} />
          </View>
        </Pressable>
        <Button3D label={lang === 'bn' ? `${n(total)}টি জায়গা দেখুন` : `Show ${total} places`} onPress={() => onApply(c, g)} disabled={total === 0} />
      </View>
    </Modal>
  );
}

/** "Around Kulaura": the searched area on a map with its nearby places numbered. */
function AreaCard({ area, near }: { area: Area; near: { d: Destination; km: number }[] }) {
  const { t, lang, n } = useT();
  const pts = near.slice(0, 9);
  return (
    <View style={{ backgroundColor: colors.surface, borderRadius: 26, borderWidth: 2, borderColor: colors.border, borderBottomWidth: 6, overflow: 'hidden' }}>
      <TileMap
        height={190}
        radius={0}
        maxZoom={11}
        points={[
          { key: '__area', lat: area.lat, lng: area.lng, tone: 'red' },
          ...pts.map((x, i) => ({ key: x.d.slug, lat: x.d.lat, lng: x.d.lng, label: n(i + 1), tone: 'teal' as const })),
        ]}
        onPointPress={(slug) => slug !== '__area' && router.push({ pathname: '/destination/[slug]', params: { slug } })}
      />
      <View style={{ padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.limeTint, alignItems: 'center', justifyContent: 'center' }}>
          <PinIcon size={22} color={colors.text} strokeWidth={2.3} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt size={18} weight={800} numberOfLines={1}>
            {lang === 'bn' ? `${area.name}-এর আশেপাশে` : `Around ${area.name}`}
          </Txt>
          <Txt size={13.5} color={colors.text3} numberOfLines={1}>
            {`${lang === 'bn' ? `${n(near.length)}টি ঘোরার জায়গা` : `${near.length} places to visit`} · ${area.full}`}
          </Txt>
        </View>
      </View>
      <Txt size={10} color={colors.text4} style={{ position: 'absolute', top: 6, left: 10 }}>
        {t('এলাকা খোঁজা: MapTiler / OpenStreetMap')}
      </Txt>
    </View>
  );
}
