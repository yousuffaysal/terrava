/**
 * S02 Onboarding: 3 value slides, progress bar, বাং/EN toggle, Skip,
 * slide-to-continue (last slide: "slide to start") → S03 preferences.
 */
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { ArrowRight, Award, CalendarDays, Flame, Route, ShieldCheck, Sun } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SlideToConfirm } from '@/components/SlideToConfirm';
import { Txt } from '@/components/Txt';
import { useLangStore, useT } from '@/i18n';
import { colors, radius, space } from '@/theme/tokens';
import { BN_MONTHS, EN_MONTHS } from '@/utils/dates';


const SLIDES = [
  { title: 'প্রতি মাসে নতুন গন্তব্য, আপনার পছন্দে', body: 'ঋতু, সরকারি ছুটি আর আগ্রহ মিলিয়ে সাজেশন। সাথে কম পরিচিত সুন্দর জায়গাও।' },
  { title: 'যাওয়ার আগে জেনে নিন পরিস্থিতি', body: 'আবহাওয়া, রাস্তা, দুর্যোগ ও স্বাস্থ্যঝুঁকি এক জায়গায়। জরুরি কিছু হলে সাথে সাথে নোটিফিকেশন।' },
  { title: 'প্রতিটি ভ্রমণ জমা থাকুক', body: 'ছবি, জেলার হিসাব, ব্যাজ আর উইশলিস্ট নিয়ে আপনার ডিজিটাল ট্রাভেল ডায়েরি।' },
];

export default function Onboarding() {
  const { t, lang } = useT();
  const setLang = useLangStore((s) => s.setLang);
  const insets = useSafeAreaInsets();
  const [i, setI] = useState(0);
  const last = i === SLIDES.length - 1;

  const next = useCallback(() => {
    if (last) router.replace('/preferences');
    else setI((x) => x + 1);
  }, [last]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16 }}>
      <View style={{ paddingHorizontal: space.screenX, gap: 16 }}>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {SLIDES.map((_, k) => (
            <View key={k} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: k <= i ? colors.ink : colors.border }} />
          ))}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', backgroundColor: colors.white, borderRadius: radius.pill, padding: 4, borderWidth: 2, borderColor: colors.border }}>
            {(['bn', 'en'] as const).map((l) => (
              <Pressable
                key={l}
                onPress={() => setLang(l)}
                accessibilityRole="button"
                accessibilityState={{ selected: lang === l }}
                style={{ minWidth: 48, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: lang === l ? colors.ink : 'transparent' }}
              >
                <Txt font="label" size={13} weight={700} color={lang === l ? colors.lime : colors.ink}>
                  {l === 'bn' ? 'বাং' : 'EN'}
                </Txt>
              </Pressable>
            ))}
          </View>
          <Pressable onPress={() => router.replace('/preferences')} accessibilityRole="button" hitSlop={12} style={{ padding: 8 }}>
            <Txt size={16} weight={600} color={colors.text2}>
              {t('এড়িয়ে যান')}
            </Txt>
          </Pressable>
        </View>
      </View>

      <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: space.screenX }}>
        {i === 0 ? <SlideSuggestion /> : i === 1 ? <SlideSituation /> : <SlidePassport />}
      </View>

      <View style={{ paddingHorizontal: space.screenX, gap: 10 }}>
        <Txt size={28} weight={800}>
          {t(SLIDES[i].title)}
        </Txt>
        <Txt size={16} color={colors.text2}>
          {t(SLIDES[i].body)}
        </Txt>
        <View style={{ height: 14 }} />
        <SlideToConfirm
          key={i}
          tone="light"
          knobColor={colors.lime}
          icon={ArrowRight}
          label={t(last ? 'স্লাইড করে শুরু করুন' : 'স্লাইড করে এগিয়ে যান')}
          onConfirm={next}
        />
      </View>

    </View>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return (
    <View style={{ backgroundColor: colors.white, borderRadius: radius.xl, borderWidth: 2, borderBottomWidth: 6, borderColor: colors.border, padding: 18, gap: 14 }}>
      {children}
    </View>
  );
}

function SlideSuggestion() {
  const { t, lang } = useT();
  const month = new Date().getMonth();
  return (
    <Card>
      <Txt font="label" size={12} weight={700} upper color={colors.limeDark}>
        {lang === 'bn' ? `${BN_MONTHS[month]} মাসের সাজেশন` : `${EN_MONTHS[month]} picks`}
      </Txt>
      <Image source={require('../../assets/slots/ob-hero-1.webp')} style={{ height: 220, borderRadius: radius.lg }} contentFit="cover" />
      <View>
        <Txt size={20} weight={800}>
          {t('নীলগিরি, বান্দরবান')}
        </Txt>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Sun size={16} color={colors.teal} />
          <Txt size={14} weight={600} color={colors.teal}>
            {t('মেঘের উপর সূর্যোদয়')}
          </Txt>
        </View>
      </View>
    </Card>
  );
}

function SlideSituation() {
  const { t } = useT();
  const days = [
    ['আজ', '২৫°'],
    ['কাল', '২৪°'],
    ['শুক্র', '২৬°'],
  ];
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Txt size={20} weight={800}>
          {t('সাজেক ভ্যালি')}
        </Txt>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.okTint, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 }}>
          <ShieldCheck size={14} color={colors.okText} />
          <Txt size={12} weight={700} color={colors.okText}>
            {t('পরিস্থিতি স্বাভাবিক')}
          </Txt>
        </View>
      </View>
      <Txt size={13} color={colors.text3}>
        {t('২ ঘণ্টা আগে হালনাগাদ')}
      </Txt>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {days.map(([d, temp]) => (
          <View key={d} style={{ flex: 1, alignItems: 'center', backgroundColor: colors.paper, borderRadius: 16, paddingVertical: 12, gap: 4 }}>
            <Txt size={13} color={colors.text3}>
              {t(d)}
            </Txt>
            <Sun size={18} color={colors.ink} />
            <Txt font="label" size={16} weight={800}>
              {t(temp)}
            </Txt>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.warnTint, borderRadius: 16, padding: 12 }}>
        <Route size={20} color={colors.ink} />
        <View style={{ flex: 1 }}>
          <Txt size={14} weight={700}>
            {t('খাগড়াছড়ি থেকে এসকর্ট')}
          </Txt>
          <Txt size={13} color={colors.text2}>
            {t('সকাল ১০টা ও বিকেল ৩টায় ছাড়ে')}
          </Txt>
        </View>
      </View>
      <Txt size={11} color={colors.text4}>
        {t('উদাহরণ')}
      </Txt>
    </Card>
  );
}

function SlidePassport() {
  const { t } = useT();
  return (
    <Card>
      <Txt font="label" size={12} weight={700} upper color={colors.limeDark}>
        {t('ডিজিটাল ট্রাভেল পাসপোর্ট')}
      </Txt>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6 }}>
        <Txt font="label" size={64} weight={800}>
          {t('২৭')}
        </Txt>
        <Txt size={18} weight={600} color={colors.text3} style={{ marginBottom: 12 }}>
          {t('/ ৬৪ জেলা')}
        </Txt>
      </View>
      <Txt size={14} color={colors.text2}>
        {t('শেষ ভ্রমণ: শ্রীমঙ্গল')}
      </Txt>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Pill icon={Award} label={t('পাহাড়প্রেমী')} bg={colors.limeTint} />
        <Pill icon={Flame} label={t('টানা ৫ মাস')} bg={colors.warnTint} />
        <Pill icon={CalendarDays} label="2022" bg={colors.infoTint} />
      </View>
      <Txt size={11} color={colors.text4}>
        {t('উদাহরণ')}
      </Txt>
    </Card>
  );
}

function Pill({ icon: Icon, label, bg }: { icon: typeof Award; label: string; bg: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: bg, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 8 }}>
      <Icon size={16} color={colors.ink} />
      <Txt size={13} weight={700}>
        {label}
      </Txt>
    </View>
  );
}
