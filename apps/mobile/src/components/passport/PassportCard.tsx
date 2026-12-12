/**
 * S14 passport card from `TERRAVA App v3.dc.html`: the closed passport tilted
 * on an ink card with the district count, countries and streak. Tapping it
 * opens the full book over the screen (close button, title, page hint).
 */
import { X } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Pressable, StatusBar, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { Txt } from '@/components/Txt';
import { useT } from '@/i18n';

import type { PassportData } from './data';
import { PassportWebView } from './PassportWebView';

type Props = { data: PassportData; districts: number; countries: number; streak: number };

export function PassportCard({ data, districts, countries, streak }: Props) {
  const { t, n } = useT();
  const [open, setOpen] = useState(false);
  const [pressed, setPressed] = useState(false);
  const labels = {
    title: t('ভ্রমণ পাসপোর্ট'),
    saved: t('পাসপোর্টের ছবি গ্যালারিতে সেভ হয়েছে।'),
    failed: t('সেভ করা গেল না। আবার চেষ্টা করুন।'),
    permission: t('ছবি সেভ করতে Photos-এর অনুমতি দিন (Settings)।'),
  };

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        accessibilityRole="button"
        accessibilityLabel={t('ভ্রমণ পাসপোর্ট খুলুন')}
        style={{ paddingBottom: 6 }}
      >
        <View style={{ position: 'absolute', left: 0, right: 0, top: 6, bottom: 0, borderRadius: 30, backgroundColor: '#000000' }} />
        <View
          style={{
            height: 224,
            borderRadius: 30,
            backgroundColor: '#141518',
            overflow: 'hidden',
            flexDirection: 'row',
            alignItems: 'center',
            gap: 20,
            paddingLeft: 22,
            paddingRight: 20,
            transform: [{ translateY: pressed ? 3 : 0 }],
          }}
        >
          <Svg style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} width="100%" height="100%">
            <Defs>
              <RadialGradient id="ppGlow" cx="24%" cy="50%" r="55%" gradientUnits="objectBoundingBox">
                <Stop offset="0" stopColor="#CDE84A" stopOpacity={0.2} />
                <Stop offset="1" stopColor="#CDE84A" stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#ppGlow)" />
          </Svg>

          <View
            pointerEvents="none"
            style={{
              width: 128,
              height: 181,
              transform: [{ rotate: '-6deg' }],
              shadowColor: '#000',
              shadowOpacity: 0.55,
              shadowRadius: 14,
              shadowOffset: { width: 0, height: 12 },
            }}
          >
            <PassportWebView data={data} view="cover" labels={labels} style={{ width: 128, height: 181 }} />
          </View>

          <View style={{ flex: 1, gap: 10, minWidth: 0 }}>
            <Txt size={17} weight={700} color="#FFFFFF">
              {t('ভ্রমণ পাসপোর্ট')}
            </Txt>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
              <Txt size={46} weight={800} color="#FFFFFF" style={{ lineHeight: 52 }}>
                {n(districts)}
              </Txt>
              <Txt size={16} color="#A3A6AC" numberOfLines={1}>
                {t('/ ৬৪ জেলা')}
              </Txt>
            </View>
            <View style={{ flexDirection: 'row', gap: 14 }}>
              <Txt size={14.5} color="#D5D7DA" numberOfLines={1}>
                {t('{n} দেশ').replace('{n}', n(countries))}
              </Txt>
              <Txt size={14.5} color="#CDE84A" numberOfLines={1}>
                {t('{n} মাস টানা').replace('{n}', n(streak))}
              </Txt>
            </View>
            <View style={{ alignSelf: 'flex-start' }}>
              <View style={{ position: 'absolute', left: 0, right: 0, top: 3, height: 40, borderRadius: 14, backgroundColor: '#8FA22B' }} />
              <View style={{ height: 40, paddingHorizontal: 14, borderRadius: 14, backgroundColor: '#CDE84A', flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Txt size={15} weight={700} color="#141518" numberOfLines={1}>
                  {t('খুলে দেখুন')}
                </Txt>
                <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="#141518" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
                  <Path d="M9 6l6 6-6 6" />
                </Svg>
              </View>
            </View>
          </View>
        </View>
      </Pressable>

      <PassportViewer visible={open} onClose={() => setOpen(false)} data={data} labels={labels} />
    </>
  );
}

function PassportViewer({ visible, onClose, data, labels }: { visible: boolean; onClose: () => void; data: PassportData; labels: Parameters<typeof PassportWebView>[0]['labels'] }) {
  const { t } = useT();
  const insets = useSafeAreaInsets();
  const [uv, setUv] = useState(false);
  const headerH = insets.top + 12 + 44 + 18;

  return (
    <Modal visible={visible} animationType="fade" presentationStyle="overFullScreen" transparent statusBarTranslucent onRequestClose={onClose}>
      <StatusBar barStyle="light-content" />
      <View style={{ flex: 1, backgroundColor: uv ? '#120C24' : '#121615' }}>
        {visible && <PassportWebView data={data} view="book" top={headerH} labels={labels} onUV={setUv} style={{ flex: 1 }} />}
        <View
          pointerEvents="box-none"
          style={{ position: 'absolute', left: 0, right: 0, top: insets.top + 12, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', gap: 12 }}
        >
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t('বন্ধ করুন')}
            hitSlop={8}
            style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,.1)', alignItems: 'center', justifyContent: 'center' }}
          >
            <X size={20} color="#F5F4EF" strokeWidth={2.4} />
          </Pressable>
          <View pointerEvents="none" style={{ flex: 1, minWidth: 0 }}>
            <Txt size={20} weight={700} color="#F5F4EF">
              {t('ভ্রমণ পাসপোর্ট')}
            </Txt>
            <Txt size={13.5} color="#B4B8B2">
              {t('পাতায় ট্যাপ করে উল্টান')}
            </Txt>
          </View>
        </View>
      </View>
    </Modal>
  );
}
