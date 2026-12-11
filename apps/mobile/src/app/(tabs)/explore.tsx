/** S05 Explore: search, category chips, List / Map / By-season, numbered pins linked to results. */
import { Search, SlidersHorizontal, X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';

import { BdMap } from '@/components/BdMap';
import { DestinationRow } from '@/components/DestinationRow';
import { Pad, TabScreen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { Chip } from '@/components/ui';
import { categories, demoUser } from '@/data/demo';
import { useT } from '@/i18n';
import { distanceKm, isInSeason, useDestinations } from '@/services/destinations';
import { uiFont } from '@/theme/fonts';
import { colors, radius, space } from '@/theme/tokens';

type View_ = 'list' | 'map';

export default function Explore() {
  const { t, n, lang } = useT();
  const { data } = useDestinations();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [mode, setMode] = useState<View_>('map');
  const [seasonOnly, setSeasonOnly] = useState(false);
  const [focused, setFocused] = useState<string | null>(null);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data?.items ?? [])
      .filter((d) => {
      if (category && !d.categories.includes(category)) return false;
      if (seasonOnly && !isInSeason(d)) return false;
      if (!q) return true;
        return [d.name.bn, d.name.en, d.region?.bn, d.region?.en].some((s) => s?.toLowerCase().includes(q));
      })
      .sort((a, b) => distanceKm(demoUser.coords, a) - distanceKm(demoUser.coords, b)); // nearest first
  }, [data, query, category, seasonOnly]);

  return (
    <TabScreen>
      <Pad gap={18}>
        <Txt size={34} weight={800}>
          {t('এক্সপ্লোর')}
        </Txt>

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View
            style={{
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              height: 60,
              paddingHorizontal: 18,
              backgroundColor: colors.white,
              borderRadius: radius.lg,
              borderWidth: 2,
              borderBottomWidth: 5,
              borderColor: colors.ink,
            }}
          >
            <Search size={20} color={colors.ink} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={t('গন্তব্য খুঁজুন')}
              placeholderTextColor={colors.text4}
              returnKeyType="search"
              style={{ flex: 1, fontSize: 17, fontFamily: uiFont(lang, 600), color: colors.ink }}
              accessibilityLabel={t('গন্তব্য খুঁজুন')}
            />
            {query ? (
              <Pressable onPress={() => setQuery('')} hitSlop={12} accessibilityRole="button" accessibilityLabel={t('মুছুন')}>
                <X size={18} color={colors.text3} />
              </Pressable>
            ) : null}
          </View>
          <View
            style={{
              width: 60,
              height: 60,
              borderRadius: radius.lg,
              backgroundColor: colors.ink,
              alignItems: 'center',
              justifyContent: 'center',
            }}
            accessibilityElementsHidden
          >
            <SlidersHorizontal size={22} color={colors.lime} />
          </View>
        </View>
      </Pad>

      <View style={{ gap: 12, marginTop: -12 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.screenX, gap: 8 }}>
          <Chip label={t('সব')} active={!category} onPress={() => setCategory(null)} />
          {categories.map((c) => (
            <Chip key={c.key} label={t(c.label)} active={category === c.key} onPress={() => setCategory(category === c.key ? null : c.key)} />
          ))}
        </ScrollView>
        <Pad>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Toggle label={t('তালিকা')} active={mode === 'list'} onPress={() => setMode('list')} />
            <Toggle label={t('মানচিত্র')} active={mode === 'map'} onPress={() => setMode('map')} />
            <Toggle label={t('ঋতু অনুযায়ী')} active={seasonOnly} onPress={() => setSeasonOnly((v) => !v)} />
          </View>
        </Pad>
      </View>

      <Pad gap={12}>
        {mode === 'map' ? (
          <BdMap
            height={340}
            pins={results.map((d) => ({ key: d.slug, lat: d.lat, lng: d.lng, label: d.name[lang], highlight: focused === d.slug }))}
            onPinPress={(slug) => setFocused(slug === focused ? null : slug)}
          />
        ) : null}

        <Txt size={13} weight={600} color={colors.text3}>
          {lang === 'bn' ? `${n(results.length)}টি জায়গা` : `${results.length} places`}
        </Txt>

        {results.length === 0 ? (
          <View style={{ padding: 24, borderRadius: radius.lg, backgroundColor: colors.white, alignItems: 'center', gap: 6 }}>
            <Txt size={16} weight={700}>
              {t('কিছু পাওয়া যায়নি')}
            </Txt>
            <Txt size={14} color={colors.text3} align="center">
              {t('অন্য নাম বা ক্যাটাগরি দিয়ে খুঁজুন')}
            </Txt>
          </View>
        ) : (
          results.map((d, i) => (
            <DestinationRow key={d.slug} d={d} index={mode === 'map' ? i : undefined} highlight={focused === d.slug} />
          ))
        )}
      </Pad>
    </TabScreen>
  );
}

function Toggle({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={{
        minHeight: 48,
        paddingHorizontal: 18,
        justifyContent: 'center',
        borderRadius: 18,
        backgroundColor: active ? colors.teal : colors.white,
        borderWidth: 2,
        borderBottomWidth: active ? 5 : 2,
        borderColor: active ? colors.deepGreen : colors.border,
      }}
    >
      <Txt size={16} weight={700} color={active ? colors.limeBright : colors.ink}>
        {label}
      </Txt>
    </Pressable>
  );
}
