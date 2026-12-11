/** S06 Destination detail: hero, live condition with source + time, practical info, "Plan with AI". */
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, ChevronRight, CloudSun, FileText, Mountain, Route, Share2, Soup, Sparkles } from 'lucide-react-native';
import { Pressable, ScrollView, Share, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SaveButton } from '@/components/SaveButton';
import { Txt } from '@/components/Txt';
import { IconButton } from '@/components/ui';
import { demoUser } from '@/data/demo';
import { destinationImages } from '@/data/images';
import { formatKm, timeAgo, useT } from '@/i18n';
import { conditionStatus, distanceKm, useDestination } from '@/services/destinations';
import { colors, radius, space } from '@/theme/tokens';

const tone = {
  ok: { bg: '#DDF2E3', border: '#B5DEC1', fg: '#16583A', dot: '#2BA35A' },
  warn: { bg: colors.warnTint, border: '#F2DDB0', fg: colors.warnText, dot: colors.warn },
  alert: { bg: '#FBE1E2', border: '#F2B8BA', fg: '#8E1F23', dot: colors.red },
  info: { bg: colors.infoTint, border: '#BBDCF2', fg: '#1F5F8B', dot: '#1F5F8B' },
};

export default function DestinationDetail() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { destination: d, isLoading } = useDestination(slug);
  const { t, lang } = useT();
  const insets = useSafeAreaInsets();

  if (!d) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.paper, paddingTop: insets.top + 16, paddingHorizontal: space.screenX, gap: 16 }}>
        <IconButton icon={ChevronLeft} label={t('ফিরে যান')} onPress={() => router.back()} />
        <Txt size={18} weight={700}>
          {isLoading ? t('লোড হচ্ছে…') : t('গন্তব্যটি পাওয়া যায়নি')}
        </Txt>
      </View>
    );
  }

  const c = tone[conditionStatus(d.condition.level)];
  const image = destinationImages[d.slug];
  const km = distanceKm(demoUser.coords, d);
  const info = [
    { icon: Route, bg: colors.warnTint, title: 'রাস্তা', body: d.roadInfo },
    { icon: Soup, bg: colors.limeTint, title: 'স্থানীয় খাবার', body: d.localFood },
    { icon: FileText, bg: colors.infoTint, title: 'অনুমতি', body: d.permits },
  ].filter((i) => i.body);

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 120 + insets.bottom }} showsVerticalScrollIndicator={false}>
        <View style={{ height: 300 + insets.top, backgroundColor: colors.limeTint }}>
          {image ? (
            <Image source={image} style={{ flex: 1 }} contentFit="cover" transition={200} />
          ) : (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              <Mountain size={64} color={colors.limeDark} />
            </View>
          )}
        </View>

        <View
          style={{
            marginTop: -36,
            backgroundColor: colors.paper,
            borderTopLeftRadius: radius.panel,
            borderTopRightRadius: radius.panel,
            paddingHorizontal: space.screenX,
            paddingTop: 26,
            gap: 22,
          }}
        >
          <View>
            <Txt size={34} weight={800}>
              {d.name[lang]}
            </Txt>
            <Txt size={16} color={colors.text2}>
              {[d.region?.[lang], d.short[lang]].filter(Boolean).join(' · ')}
            </Txt>
            <Txt size={13} color={colors.text3} style={{ marginTop: 2 }}>
              {lang === 'bn' ? `${demoUser.location} থেকে ${formatKm(km, lang)} (সরলরেখায়)` : `${formatKm(km, lang)} from Mirpur, Dhaka (straight line)`}
            </Txt>
          </View>

          {/* Condition card: always with source and freshness (Handoff §6) */}
          <Pressable
            onPress={() => router.navigate('/safety')}
            accessibilityRole="button"
            style={{
              backgroundColor: c.bg,
              borderRadius: radius.lg,
              borderWidth: 2,
              borderBottomWidth: 6,
              borderColor: c.border,
              padding: 18,
              gap: 14,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: c.dot }} />
              <View style={{ flex: 1 }}>
                <Txt size={20} weight={800} color={c.fg}>
                  {d.condition.label[lang]}
                </Txt>
                <Txt size={14} color={c.fg}>
                  {[d.condition.source, `${t('হালনাগাদ')} ${timeAgo(d.condition.updatedAt, lang)}`].filter(Boolean).join(' · ')}
                </Txt>
              </View>
              <ChevronRight size={22} color={c.fg} />
            </View>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                backgroundColor: colors.white,
                borderRadius: 18,
                padding: 14,
              }}
            >
              <CloudSun size={22} color={colors.text3} />
              <Txt size={14} color={colors.text2} style={{ flex: 1 }}>
                {t('৩ দিনের আবহাওয়া শীঘ্রই আসছে')}
              </Txt>
            </View>
          </Pressable>

          {info.length ? (
            <View style={{ gap: 18 }}>
              {info.map(({ icon: Icon, bg, title, body }) => (
                <View key={title} style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
                  <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon size={24} color={colors.ink} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Txt size={14} color={colors.text3}>
                      {t(title)}
                    </Txt>
                    <Txt size={17} weight={700}>
                      {body![lang]}
                    </Txt>
                  </View>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      </ScrollView>

      {/* Floating top buttons over the hero */}
      <View
        style={{
          position: 'absolute',
          top: insets.top + 10,
          left: space.screenX,
          right: space.screenX,
          flexDirection: 'row',
          justifyContent: 'space-between',
        }}
      >
        <IconButton icon={ChevronLeft} label={t('ফিরে যান')} onPress={() => router.back()} />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <IconButton
            icon={Share2}
            label={t('শেয়ার করুন')}
            onPress={() => Share.share({ message: `${d.name[lang]} · TERRAVA` })}
          />
          <SaveButton destinationId={d.id} diameter={48} />
        </View>
      </View>

      {/* Bottom CTA */}
      <View
        style={{
          position: 'absolute',
          left: space.screenX,
          right: space.screenX,
          bottom: insets.bottom + 12,
        }}
      >
        <Pressable
          onPress={() => router.push({ pathname: '/plan/new', params: { slug: d.slug } })}
          accessibilityRole="button"
          style={({ pressed }) => ({
            height: 64,
            borderRadius: 24,
            backgroundColor: colors.ink,
            borderBottomWidth: 5,
            borderBottomColor: '#000',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            transform: [{ scale: pressed ? 0.98 : 1 }],
          })}
        >
          <Sparkles size={22} color={colors.lime} />
          <Txt size={19} weight={800} color={colors.white}>
            {t('AI দিয়ে প্ল্যান করুন')}
          </Txt>
        </Pressable>
      </View>
    </View>
  );
}
