/**
 * Trips tab: personal trips list + "new trip".
 * TODO: Personal / Group segmented control and group hub (S16).
 */
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { LogIn, Mountain, Plus, Sparkles } from 'lucide-react-native';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { Pad, TabScreen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { Card } from '@/components/ui';
import { destinationImages } from '@/data/images';
import { useT } from '@/i18n';
import { useSession } from '@/services/auth';
import { useMyTrips } from '@/services/trips';
import { dateRange } from '@/utils/dates';
import { colors, radius } from '@/theme/tokens';

export default function Trips() {
  const { t, lang } = useT();
  const session = useSession();
  const trips = useMyTrips();

  return (
    <TabScreen>
      <Pad gap={18}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Txt size={34} weight={800}>
            {t('ট্রিপ')}
          </Txt>
          <Pressable
            onPress={() => router.push('/plan/new')}
            accessibilityRole="button"
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 48, paddingHorizontal: 16, borderRadius: radius.pill, backgroundColor: colors.lime }}
          >
            <Plus size={20} color={colors.ink} />
            <Txt size={15} weight={800}>
              {t('নতুন ট্রিপ')}
            </Txt>
          </Pressable>
        </View>

        {!session ? (
          <Card style={{ gap: 12 }}>
            <Txt size={18} weight={800}>
              {t('আপনার ট্রিপ এখানে থাকবে')}
            </Txt>
            <Txt size={14} color={colors.text2}>
              {t('সাইন ইন করলে ট্রিপ সেভ হবে, বন্ধুদের সাথে শেয়ার করা যাবে।')}
            </Txt>
            <Pressable
              onPress={() => router.push('/sign-in')}
              accessibilityRole="button"
              style={{ height: 54, borderRadius: radius.pill, backgroundColor: colors.ink, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' }}
            >
              <LogIn size={20} color={colors.lime} />
              <Txt size={16} weight={700} color={colors.lime}>
                {t('সাইন ইন করুন')}
              </Txt>
            </Pressable>
          </Card>
        ) : trips.isLoading ? (
          <ActivityIndicator color={colors.teal} />
        ) : trips.error ? (
          <Txt size={15} color={colors.red}>
            {t('কিছু একটা ভুল হয়েছে। আবার চেষ্টা করুন।')}
          </Txt>
        ) : !trips.data?.length ? (
          <Card style={{ gap: 10, alignItems: 'flex-start' }}>
            <Sparkles size={26} color={colors.limeDark} />
            <Txt size={18} weight={800}>
              {t('এখনো কোনো ট্রিপ নেই')}
            </Txt>
            <Txt size={14} color={colors.text2}>
              {t('গন্তব্য বেছে নিন, তারিখ দিন, দিনভিত্তিক প্ল্যান তৈরি হবে।')}
            </Txt>
          </Card>
        ) : (
          trips.data.map((trip) => {
            const img = trip.destination ? destinationImages[trip.destination.slug] : undefined;
            return (
              <Pressable
                key={trip.id}
                onPress={() => router.push({ pathname: '/trip/[id]', params: { id: trip.id } })}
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
                  borderColor: colors.border,
                  transform: [{ scale: pressed ? 0.98 : 1 }],
                })}
              >
                <View style={{ width: 76, height: 76, borderRadius: 18, overflow: 'hidden', backgroundColor: colors.limeTint, alignItems: 'center', justifyContent: 'center' }}>
                  {img ? <Image source={img} style={{ width: '100%', height: '100%' }} contentFit="cover" /> : <Mountain size={28} color={colors.limeDark} />}
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt size={18} weight={800} numberOfLines={1}>
                    {trip.title}
                  </Txt>
                  <Txt size={14} color={colors.text3}>
                    {dateRange(trip.start_date, trip.end_date, lang)}
                  </Txt>
                  {trip.plan_source !== 'manual' ? (
                    <Txt size={12} weight={600} color={colors.limeDark}>
                      {t(trip.plan_source === 'ai' ? 'AI প্ল্যান' : 'প্রাথমিক খসড়া')}
                    </Txt>
                  ) : null}
                </View>
              </Pressable>
            );
          })
        )}
      </Pad>
    </TabScreen>
  );
}
