import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { formatKm, useT } from '@/i18n';
import { useSession } from '@/services/auth';
import { distanceKm, photoOf, type Destination } from '@/services/destinations';
import { useMyLocation } from '@/services/location';
import { useSavedIds, useToggleSaved } from '@/services/saved';
import { colors } from '@/theme/tokens';

import { Photo, PressCard } from './home';
import { BookmarkFilledIcon, BookmarkIcon } from './icons';
import { Txt } from './Txt';

/** Condition colours from S05: normal green, caution amber, warning/closed red. */
const TONE: Record<Destination['condition']['level'], string> = {
  normal: '#1E7A45',
  caution: '#9A5B00',
  warning: colors.red,
  closed: colors.red,
};

/** Explore result row (S05): photo, name, region · distance, live condition, bookmark. */
export function DestinationRow({
  d,
  index,
  highlight,
  from,
}: {
  d: Destination;
  index?: number;
  highlight?: boolean;
  /** Measure the distance from this point (a searched area) instead of the traveller. */
  from?: { lat: number; lng: number; name: string };
}) {
  const { t, lang, n } = useT();
  const loc = useMyLocation();
  const session = useSession();
  const saved = useSavedIds();
  const toggle = useToggleSaved();
  const isSaved = !!d.id && !!saved.data?.has(d.id);
  const tone = TONE[d.condition.level];

  return (
    <PressCard
      onPress={() => router.push({ pathname: '/destination/[slug]', params: { slug: d.slug } })}
      label={d.name[lang]}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        padding: 12,
        backgroundColor: colors.surface,
        borderRadius: 24,
        borderWidth: 2,
        borderBottomWidth: 5,
        borderColor: highlight ? colors.teal : colors.border,
      }}
    >
      <View>
        <Photo source={photoOf(d)} radius={18} style={{ width: 96, height: 96 }} />
        {index !== undefined ? (
          <View
            style={{
              position: 'absolute',
              top: 6,
              left: 6,
              width: 26,
              height: 26,
              borderRadius: 13,
              backgroundColor: highlight ? colors.teal : colors.ink,
              borderWidth: 2,
              borderColor: colors.white,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Txt size={12} weight={700} color={highlight ? colors.limeBright : colors.white} style={{ lineHeight: 16 }}>
              {n(index + 1)}
            </Txt>
          </View>
        ) : null}
      </View>
      <View style={{ flex: 1, gap: 3, minWidth: 0 }}>
        <Txt size={19} weight={700} numberOfLines={1}>
          {d.name[lang]}
        </Txt>
        <Txt size={15} color={colors.text2} numberOfLines={1}>
          {[d.region?.[lang], from ? (lang === 'bn' ? `${from.name} থেকে ${formatKm(distanceKm(from, d), lang)}` : `${formatKm(distanceKm(from, d), lang)} from ${from.name}`) : formatKm(distanceKm(loc.coords, d), lang)].filter(Boolean).join(' · ')}
        </Txt>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
          <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: tone }} />
          <Txt size={15} weight={600} color={tone} numberOfLines={1} style={{ flexShrink: 1 }}>
            {d.condition.label[lang]}
          </Txt>
        </View>
      </View>
      <Pressable
        onPress={() => {
          if (!session) return router.push('/sign-in');
          if (d.id) toggle.mutate({ destinationId: d.id, saved: isSaved });
        }}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={t(isSaved ? 'সেভ করা হয়েছে' : 'সেভ করুন')}
        accessibilityState={{ selected: isSaved }}
        style={({ pressed }) => ({
          width: 42,
          height: 42,
          borderRadius: 21,
          backgroundColor: isSaved ? colors.limeTint : colors.paper,
          alignItems: 'center',
          justifyContent: 'center',
          transform: [{ scale: pressed ? 0.9 : 1 }],
        })}
      >
        {isSaved ? <BookmarkFilledIcon size={20} color={colors.teal} /> : <BookmarkIcon size={20} color={colors.text} />}
      </Pressable>
    </PressCard>
  );
}
