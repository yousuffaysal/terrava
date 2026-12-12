/**
 * S08 Day-by-day plan: day tabs, timeline, packing checklist, optional budget.
 * Draft plans (plan_source = 'draft') are labelled as drafts, never as AI;
 * AI plans carry a check-before-you-go note.
 * TODO: live co-editing presence, edit/reorder items, regenerate a day with AI.
 */
import { router, useLocalSearchParams } from 'expo-router';
import {
  Bed,
  Bus,
  Check,
  ChevronLeft,
  Coffee,
  MapPin,
  Share2,
  Sparkles,
  Sun,
  Utensils,
  Wallet,
  type LucideIcon,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Share, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Txt } from '@/components/Txt';
import { Button3D, IconButton } from '@/components/ui';
import { formatNumber, toBanglaDigits, useT } from '@/i18n';
import { formatTime } from '@/utils/dates';
import { useSession } from '@/services/auth';
import { useTrip, useTogglePacked } from '@/services/trips';
import { colors, radius, space } from '@/theme/tokens';

const KIND_ICON: Record<string, LucideIcon> = {
  travel: Bus,
  stay: Bed,
  food: Utensils,
  activity: MapPin,
  sight: Sun,
  rest: Coffee,
};

export default function TripPlan() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, lang } = useT();
  const insets = useSafeAreaInsets();
  const session = useSession();
  const { data: trip, isLoading, error } = useTrip(id);
  const togglePacked = useTogglePacked(id);
  const [dayIndex, setDayIndex] = useState(0);
  const [showPacking, setShowPacking] = useState(false);

  const days = useMemo(() => {
    const dates = Array.from(new Set((trip?.items ?? []).map((i) => i.item_date))).sort();
    return dates.map((date) => ({ date, items: (trip?.items ?? []).filter((i) => i.item_date === date) }));
  }, [trip]);

  if (!session || error || (!isLoading && !trip)) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.paper, paddingTop: insets.top + 16, paddingHorizontal: space.screenX, gap: 16 }}>
        <IconButton icon={ChevronLeft} label={t('ফিরে যান')} onPress={() => router.back()} />
        <Txt size={16}>{!session ? t('ট্রিপ দেখতে সাইন ইন করুন।') : t('ট্রিপটি খোলা যায়নি।')}</Txt>
        {!session ? <Button3D label={t('সাইন ইন করুন')} tone="ink" onPress={() => router.push('/sign-in')} /> : null}
      </View>
    );
  }
  if (!trip) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.paper, paddingTop: insets.top + 16, paddingHorizontal: space.screenX, gap: 16 }}>
        <IconButton icon={ChevronLeft} label={t('ফিরে যান')} onPress={() => router.back()} />
        {error ? (
          <Txt size={16}>{t('ট্রিপটি খোলা যায়নি।')}</Txt>
        ) : (
          <ActivityIndicator color={colors.teal} />
        )}
      </View>
    );
  }

  const packed = trip.packing.filter((p) => p.packed).length;
  const day = days[Math.min(dayIndex, Math.max(0, days.length - 1))];

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: space.screenX, paddingBottom: insets.bottom + 40, gap: 20 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <IconButton icon={ChevronLeft} label={t('ফিরে যান')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/trips'))} />
          <Pressable
            onPress={() => Share.share({ message: `${trip.title} · TERRAVA` })}
            accessibilityRole="button"
            accessibilityLabel={t('শেয়ার করুন')}
            style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}
          >
            <Share2 size={20} color={colors.lime} />
          </Pressable>
        </View>

        <View style={{ gap: 6 }}>
          <Txt size={32} weight={800}>
            {trip.title}
          </Txt>
          {trip.plan_source === 'draft' || trip.plan_source === 'ai' ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: colors.limeTint, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 5 }}>
              <Sparkles size={14} color={colors.limeDark} />
              <Txt size={13} weight={600} color={colors.text2}>
                {t(trip.plan_source === 'ai' ? 'AI প্ল্যান · যাওয়ার আগে তথ্য যাচাই করুন' : 'প্রাথমিক খসড়া · AI এখন পাওয়া যায়নি')}
              </Txt>
            </View>
          ) : null}
          <Txt size={14} color={colors.text3}>
            {lang === 'bn'
              ? `${formatNumber(trip.party_size, lang)} জন${trip.origin ? ` · ${trip.origin} থেকে` : ''}`
              : `${trip.party_size} ${trip.party_size === 1 ? 'person' : 'people'}${trip.origin ? ` · from ${trip.origin}` : ''}`}
          </Txt>
        </View>

        {days.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
            {days.map((d, k) => {
              const on = k === dayIndex;
              return (
                <Pressable
                  key={d.date}
                  onPress={() => setDayIndex(k)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                  style={{
                    minWidth: 100,
                    height: 56,
                    paddingHorizontal: 18,
                    borderRadius: 20,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: on ? colors.ink : colors.surface,
                    borderWidth: 2,
                    borderBottomWidth: on ? 5 : 2,
                    borderColor: on ? '#000' : colors.border,
                  }}
                >
                  <Txt size={18} weight={800} color={on ? colors.white : colors.text}>
                    {(() => {
                      // Day number counts from the trip's start date, so a plan with a gap still labels days correctly.
                      const no = trip.start_date ? Math.round((Date.parse(d.date) - Date.parse(trip.start_date)) / 86_400_000) + 1 : k + 1;
                      return lang === 'bn' ? `দিন ${toBanglaDigits(String(no))}` : `Day ${no}`;
                    })()}
                  </Txt>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}

        {day ? (
          <View>
            {day.items.map((item, k) => {
              const Icon = KIND_ICON[item.kind] ?? MapPin;
              const first = k === 0;
              const lastItem = k === day.items.length - 1;
              return (
                <View key={item.id} style={{ flexDirection: 'row', gap: 16 }}>
                  <View style={{ alignItems: 'center', width: 56 }}>
                    <View
                      style={{
                        width: 56,
                        height: 56,
                        borderRadius: 28,
                        backgroundColor: first ? colors.lime : colors.surface,
                        borderWidth: first ? 0 : 2,
                        borderColor: colors.border,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Icon size={22} color={(first ? colors.ink : colors.text)} />
                    </View>
                    {!lastItem ? <View style={{ flex: 1, width: 2, backgroundColor: colors.border, marginVertical: 4 }} /> : null}
                  </View>
                  <View style={{ flex: 1, paddingBottom: 22, paddingTop: 2 }}>
                    <Txt font="label" size={14} weight={700} color={colors.text2}>
                      {formatTime(item.start_time, lang)}
                    </Txt>
                    <Txt size={18} weight={800}>
                      {item.title}
                    </Txt>
                    {item.description ? (
                      <Txt size={15} color={colors.text2}>
                        {item.description}
                      </Txt>
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>
        ) : (
          <Txt size={15} color={colors.text3}>
            {t('এই ট্রিপে এখনো কোনো পরিকল্পনা নেই।')}
          </Txt>
        )}

        <View style={{ flexDirection: 'row', gap: 12 }}>
          {trip.budget_bdt ? (
            <View style={{ flex: 1, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 2, borderBottomWidth: 6, borderColor: colors.border, padding: 16, gap: 4 }}>
              <Wallet size={18} color={colors.text3} />
              <Txt size={14} color={colors.text3}>
                {t('বাজেট')}
              </Txt>
              <Txt font="label" size={20} weight={800}>
                {`৳${formatNumber(trip.budget_bdt, lang)}`}
              </Txt>
              <Txt size={13} color={colors.text3}>
                {t('জনপ্রতি')}
              </Txt>
            </View>
          ) : null}
          <Pressable
            onPress={() => setShowPacking((v) => !v)}
            accessibilityRole="button"
            accessibilityState={{ expanded: showPacking }}
            style={{ flex: 1, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 2, borderBottomWidth: 6, borderColor: colors.border, padding: 16, gap: 8 }}
          >
            <Txt size={14} color={colors.text3}>
              {t('প্যাকিং')}
            </Txt>
            <Txt font="label" size={22} weight={800}>
              {`${formatNumber(packed, lang)} / ${formatNumber(trip.packing.length, lang)}`}
            </Txt>
            <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.paper, overflow: 'hidden' }}>
              <View style={{ width: `${trip.packing.length ? (packed / trip.packing.length) * 100 : 0}%`, height: '100%', backgroundColor: colors.teal }} />
            </View>
          </Pressable>
        </View>

        {showPacking ? (
          <View style={{ backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 2, borderColor: colors.border, paddingVertical: 6 }}>
            {trip.packing.map((p) => (
              <Pressable
                key={p.id}
                onPress={() => togglePacked.mutate({ id: p.id, packed: !p.packed })}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: p.packed }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingHorizontal: 16 }}
              >
                <View
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: 8,
                    borderWidth: 2,
                    borderColor: p.packed ? colors.teal : colors.borderStrong,
                    backgroundColor: p.packed ? colors.teal : colors.surface,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {p.packed ? <Check size={16} color={colors.white} strokeWidth={3} /> : null}
                </View>
                <Txt size={16} color={p.packed ? colors.text3 : colors.text} style={{ textDecorationLine: p.packed ? 'line-through' : 'none', flex: 1 }}>
                  {p.label}
                </Txt>
              </Pressable>
            ))}
          </View>
        ) : null}

        {trip.wishes ? (
          <View style={{ borderRadius: radius.lg, borderWidth: 2, borderStyle: 'dashed', borderColor: colors.borderStrong, padding: 16 }}>
            <Txt size={13} color={colors.text3}>
              {t('আপনার ইচ্ছা')}
            </Txt>
            <Txt size={16}>{trip.wishes}</Txt>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}
