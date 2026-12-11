import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Mountain } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { demoUser } from '@/data/demo';
import { destinationImages } from '@/data/images';
import { formatKm, useT } from '@/i18n';
import { conditionStatus, distanceKm, type Destination } from '@/services/destinations';
import { colors, radius } from '@/theme/tokens';

import { SaveButton } from './SaveButton';
import { Txt } from './Txt';

const dot: Record<string, string> = { ok: colors.okText, warn: '#B26A00', alert: colors.red, info: colors.text3 };

/** Explore result row (S05): photo, name, region · distance, live condition. */
export function DestinationRow({ d, index, highlight }: { d: Destination; index?: number; highlight?: boolean }) {
  const { lang } = useT();
  const status = conditionStatus(d.condition.level);
  const km = distanceKm(demoUser.coords, d);
  const image = destinationImages[d.slug];

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/destination/[slug]', params: { slug: d.slug } })}
      accessibilityRole="button"
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        padding: 12,
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        borderWidth: 2,
        borderBottomWidth: 6,
        borderColor: highlight ? colors.teal : colors.border,
        transform: [{ scale: pressed ? 0.98 : 1 }],
      })}
    >
      <View style={{ width: 92, height: 92, borderRadius: 18, overflow: 'hidden', backgroundColor: colors.limeTint }}>
        {image ? (
          <Image source={image} style={{ flex: 1 }} contentFit="cover" transition={150} />
        ) : (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <Mountain size={30} color={colors.limeDark} />
          </View>
        )}
        {index !== undefined ? (
          <View
            style={{
              position: 'absolute',
              top: 6,
              left: 6,
              width: 24,
              height: 24,
              borderRadius: 12,
              backgroundColor: highlight ? colors.teal : colors.ink,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Txt font="label" size={11} weight={800} color={highlight ? colors.lime : colors.white}>
              {String(index + 1)}
            </Txt>
          </View>
        ) : null}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt size={18} weight={700} numberOfLines={1}>
          {d.name[lang]}
        </Txt>
        <Txt size={13} color={colors.text3} numberOfLines={1}>
          {[d.region?.[lang], formatKm(km, lang)].filter(Boolean).join(' · ')}
        </Txt>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: dot[status] }} />
          <Txt size={14} weight={600} color={dot[status]} numberOfLines={1} style={{ flexShrink: 1 }}>
            {d.condition.label[lang]}
          </Txt>
        </View>
      </View>
      <SaveButton destinationId={d.id} diameter={44} />
    </Pressable>
  );
}
