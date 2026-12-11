/** S06 Destination detail: hero, live condition with source + time, practical info, "Plan with AI". */
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, ChevronRight, Cloud, CloudFog, CloudLightning, CloudRain, FileText, Mountain, Navigation, Route, Share2, Soup, Sparkles, Sun } from 'lucide-react-native';
import { Linking, Platform, Pressable, ScrollView, Share, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CheckIcon, PinIcon } from '@/components/icons';
import { SaveButton } from '@/components/SaveButton';
import { TileMap, mapConfigured } from '@/components/TileMap';
import { Txt } from '@/components/Txt';
import { IconButton } from '@/components/ui';
import { formatKm, formatNumber, timeAgo, useT, type Lang } from '@/i18n';
import { conditionStatus, distanceKm, photoCredit, photoOf, useDestination } from '@/services/destinations';
import { useSession } from '@/services/auth';
import { useMyLocation } from '@/services/location';
import { useCheckIn, useRemoveVisit, useVisits } from '@/services/passport';
import { dayLabel, skyLabel, skyOf, useForecast, type Sky } from '@/services/weather';
import { colors, radius, space } from '@/theme/tokens';

const SKY_ICON: Record<Sky, typeof Sun> = {
  sun: Sun,
  cloud: Cloud,
  fog: CloudFog,
  rain: CloudRain,
  storm: CloudLightning,
};

function directions(lat: number, lng: number, name: string) {
  const ll = `${lat},${lng}`;
  const web = `https://www.google.com/maps/dir/?api=1&destination=${ll}`;
  const native = Platform.OS === 'ios' ? `maps://?daddr=${ll}&q=${encodeURIComponent(name)}` : `geo:${ll}?q=${ll}(${encodeURIComponent(name)})`;
  if (Platform.OS === 'web') return void Linking.openURL(web);
  Linking.openURL(native).catch(() => Linking.openURL(web));
}

function Forecast({ lat, lng, lang }: { lat: number; lng: number; lang: Lang }) {
  const { t } = useT();
  const f = useForecast(lat, lng);
  if (!f.data)
    return (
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
        <Cloud size={22} color={colors.text3} />
        <Txt size={14} color={colors.text2} style={{ flex: 1 }}>
          {f.isError ? t('আবহাওয়া এখন পাওয়া যাচ্ছে না') : t('আবহাওয়া লোড হচ্ছে…')}
        </Txt>
      </View>
    );
  return (
    <View
      style={{
        backgroundColor: colors.white,
        borderRadius: 18,
        padding: 12,
        gap: 8,
      }}
    >
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {f.data.map((day, i) => {
          const Icon = SKY_ICON[skyOf(day.code)];
          return (
            <View
              key={day.date}
              style={{
                flex: 1,
                alignItems: 'center',
                gap: 4,
                paddingVertical: 6,
                borderRadius: 14,
                backgroundColor: i === 0 ? colors.paper : 'transparent',
              }}
            >
              <Txt size={13} weight={700} color={colors.text2} numberOfLines={1}>
                {dayLabel(day.date, i, lang)}
              </Txt>
              <Icon size={26} color={colors.ink} />
              <Txt size={15} weight={800}>
                {`${formatNumber(day.max, lang)}° / ${formatNumber(day.min, lang)}°`}
              </Txt>
              <Txt size={12} color={colors.text3} numberOfLines={1}>
                {day.rain != null && day.rain >= 20 ? `${skyLabel(day.code, lang)} · ${formatNumber(day.rain, lang)}%` : skyLabel(day.code, lang)}
              </Txt>
            </View>
          );
        })}
      </View>
      <Txt size={11} color={colors.text3} style={{ textAlign: 'right' }}>
        Open-Meteo
      </Txt>
    </View>
  );
}

const tone = {
  ok: { bg: '#DDF2E3', border: '#B5DEC1', fg: '#16583A', dot: '#2BA35A' },
  warn: {
    bg: colors.warnTint,
    border: '#F2DDB0',
    fg: colors.warnText,
    dot: colors.warn,
  },
  alert: { bg: '#FBE1E2', border: '#F2B8BA', fg: '#8E1F23', dot: colors.red },
  info: {
    bg: colors.infoTint,
    border: '#BBDCF2',
    fg: '#1F5F8B',
    dot: '#1F5F8B',
  },
};

export default function DestinationDetail() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { destination: d, isLoading } = useDestination(slug);
  const { t, lang } = useT();
  const insets = useSafeAreaInsets();
  const me = useMyLocation();

  if (!d) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.paper,
          paddingTop: insets.top + 16,
          paddingHorizontal: space.screenX,
          gap: 16,
        }}
      >
        <IconButton icon={ChevronLeft} label={t('ফিরে যান')} onPress={() => router.back()} />
        <Txt size={18} weight={700}>
          {isLoading ? t('লোড হচ্ছে…') : t('গন্তব্যটি পাওয়া যায়নি')}
        </Txt>
      </View>
    );
  }

  const c = tone[conditionStatus(d.condition.level)];
  const image = photoOf(d);
  const credit = photoCredit(d);
  const km = distanceKm(me.coords, d);
  const from = me.status === 'granted' ? (me.place ?? t('আপনার অবস্থান')) : t('ঢাকা');
  const info = [
    { icon: Route, bg: colors.warnTint, title: 'রাস্তা', body: d.roadInfo },
    {
      icon: Soup,
      bg: colors.limeTint,
      title: 'স্থানীয় খাবার',
      body: d.localFood,
    },
    { icon: FileText, bg: colors.infoTint, title: 'অনুমতি', body: d.permits },
  ].filter((i) => i.body);

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 120 + insets.bottom }} showsVerticalScrollIndicator={false}>
        <View style={{ height: 300 + insets.top, backgroundColor: colors.limeTint }}>
          {image ? (
            <Image source={image} style={{ flex: 1 }} contentFit="cover" transition={200} />
          ) : (
            <View
              style={{
                flex: 1,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Mountain size={64} color={colors.limeDark} />
            </View>
          )}
          {credit ? (
            <View
              style={{
                position: 'absolute',
                right: 10,
                bottom: 46,
                maxWidth: '80%',
                backgroundColor: 'rgba(0,0,0,0.45)',
                borderRadius: 10,
                paddingHorizontal: 8,
                paddingVertical: 2,
              }}
            >
              <Txt size={10} color="#fff" numberOfLines={1}>
                {`📷 ${credit}`}
              </Txt>
            </View>
          ) : null}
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
              {lang === 'bn' ? `${from} থেকে ${formatKm(km, lang)} (সরলরেখায়)` : `${formatKm(km, lang)} from ${from} (straight line)`}
            </Txt>
            {d.textSource ? (
              <Pressable
                onPress={() => Linking.openURL((lang === 'bn' ? d.textSource!.bn : d.textSource!.en) ?? d.textSource!.en ?? d.textSource!.bn!)}
                accessibilityRole="link"
                hitSlop={8}
              >
                <Txt size={12} color={colors.text3} style={{ textDecorationLine: 'underline' }}>
                  {t('তথ্যসূত্র: উইকিপিডিয়া (CC BY-SA)')}
                </Txt>
              </Pressable>
            ) : null}
          </View>

          {d.id ? <CheckInButton destinationId={d.id} /> : null}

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
              <View
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: 6,
                  backgroundColor: c.dot,
                }}
              />
              <View style={{ flex: 1 }}>
                <Txt size={20} weight={800} color={c.fg}>
                  {d.condition.label[lang]}
                </Txt>
                {d.condition.source ? (
                  <Txt size={14} color={c.fg}>
                    {`${d.condition.source} · ${t('হালনাগাদ')} ${timeAgo(d.condition.updatedAt, lang)}`}
                  </Txt>
                ) : null}
              </View>
              <ChevronRight size={22} color={c.fg} />
            </View>
            <Forecast lat={d.lat} lng={d.lng} lang={lang} />
          </Pressable>

          {mapConfigured ? (
            <View style={{ gap: 10 }}>
              <TileMap
                height={200}
                maxZoom={11}
                points={[
                  {
                    key: d.slug,
                    lat: d.lat,
                    lng: d.lng,
                    tone: 'teal',
                  },
                ]}
                renderPoint={(_, x, y) => (
                  <View
                    style={{
                      position: 'absolute',
                      left: x - 20,
                      top: y - 46,
                      alignItems: 'center',
                    }}
                  >
                    <View
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 20,
                        backgroundColor: colors.teal,
                        borderWidth: 3,
                        borderColor: colors.white,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Mountain size={20} color={colors.limeBright} />
                    </View>
                    <View
                      style={{
                        width: 3,
                        height: 8,
                        backgroundColor: colors.white,
                      }}
                    />
                  </View>
                )}
              />
              <Pressable
                onPress={() => directions(d.lat, d.lng, d.name.en)}
                accessibilityRole="button"
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  height: 52,
                  borderRadius: 18,
                  borderWidth: 2,
                  borderBottomWidth: 5,
                  borderColor: colors.border,
                  backgroundColor: colors.white,
                  transform: [{ scale: pressed ? 0.98 : 1 }],
                })}
              >
                <Navigation size={20} color={colors.teal} />
                <Txt size={16} weight={800} color={colors.teal}>
                  {t('ম্যাপে রাস্তা দেখুন')}
                </Txt>
              </Pressable>
            </View>
          ) : null}

          {info.length ? (
            <View style={{ gap: 18 }}>
              {info.map(({ icon: Icon, bg, title, body }) => (
                <View
                  key={title}
                  style={{
                    flexDirection: 'row',
                    gap: 16,
                    alignItems: 'center',
                  }}
                >
                  <View
                    style={{
                      width: 56,
                      height: 56,
                      borderRadius: 28,
                      backgroundColor: bg,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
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
            onPress={() =>
              Share.share({
                message: `${d.name[lang]} · ${d.short[lang]}\nhttps://www.google.com/maps/search/?api=1&query=${d.lat},${d.lng}\nTERRAVA`,
              })
            }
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

/** "I've been here": adds the place (and its district) to the passport. Verified when made on site. */
function CheckInButton({ destinationId }: { destinationId: string }) {
  const { t } = useT();
  const session = useSession();
  const visits = useVisits();
  const checkIn = useCheckIn();
  const remove = useRemoveVisit();
  const mine = visits.data?.find((v) => v.destinationId === destinationId);
  const busy = checkIn.isPending || remove.isPending;
  const onPress = () => {
    if (!session) return router.push('/sign-in');
    if (busy) return;
    if (mine) remove.mutate(destinationId);
    else checkIn.mutate(destinationId);
  };
  const label = busy ? t('একটু অপেক্ষা করুন…') : mine ? (mine.verified ? t('গিয়েছি · লোকেশনে যাচাই করা') : t('গিয়েছি · পাসপোর্টে যোগ হয়েছে')) : t('আমি এখানে গিয়েছি');
  return (
    <View style={{ gap: 6 }}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityState={{ selected: !!mine, busy }}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          minHeight: 52,
          paddingHorizontal: 16,
          borderRadius: 18,
          borderWidth: 2,
          borderBottomWidth: 5,
          borderColor: mine ? colors.limeDark : colors.ink,
          backgroundColor: mine ? colors.lime : colors.white,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        })}
      >
        {mine ? <CheckIcon size={20} color={colors.ink} strokeWidth={3} /> : <PinIcon size={20} color={colors.ink} strokeWidth={2.3} />}
        <Txt size={16} weight={700} numberOfLines={1}>
          {label}
        </Txt>
      </Pressable>
      {checkIn.isError ? (
        <Txt size={13} color={colors.red}>
          {t('কিছু একটা ভুল হয়েছে। আবার চেষ্টা করুন।')}
        </Txt>
      ) : mine ? (
        <Txt size={13} color={colors.text3}>
          {t('আবার চাপলে পাসপোর্ট থেকে সরে যাবে।')}
        </Txt>
      ) : null}
    </View>
  );
}
