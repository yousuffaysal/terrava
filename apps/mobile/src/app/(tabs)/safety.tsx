/** S09 Safety overview: destination status + six risk topics. */
import { router } from 'expo-router';
import {
  Ban,
  Bell,
  Construction,
  Droplet,
  MapPin,
  PhoneCall,
  ShieldCheck,
  Siren,
  Sun,
  TriangleAlert,
  Waves,
  type LucideIcon,
} from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Pad, TabScreen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { Card } from '@/components/ui';
import { riskTopics } from '@/data/demo';
import { useT } from '@/i18n';
import { colors, radius, space } from '@/theme/tokens';

const icons: Record<(typeof riskTopics)[number]['icon'], LucideIcon> = {
  Sun,
  Construction,
  TriangleAlert,
  Waves,
  Droplet,
  Ban,
};

export default function Safety() {
  const { t } = useT();
  const insets = useSafeAreaInsets();
  const [alerts, setAlerts] = useState(true);

  return (
    <TabScreen padTop={false}>
      {/* Teal header panel */}
      <View
        style={{
          backgroundColor: colors.teal,
          paddingTop: insets.top + space.screenTop,
          paddingHorizontal: space.screenX,
          paddingBottom: 28,
          borderBottomLeftRadius: radius.panel,
          borderBottomRightRadius: radius.panel,
          gap: 22,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Txt size={32} weight={800} color={colors.white}>
            {t('নিরাপত্তা')}
          </Txt>
          <Pressable
            accessibilityRole="button"
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              backgroundColor: colors.deepGreen,
              borderRadius: radius.md,
              paddingHorizontal: 14,
              minHeight: 44,
            }}
          >
            <MapPin size={16} color={colors.limeBright} />
            <Txt size={15} weight={700} color={colors.limeBright}>
              {t('সাজেক ভ্যালি')}
            </Txt>
          </Pressable>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <View
            style={{
              width: 76,
              height: 76,
              borderRadius: 38,
              borderWidth: 4,
              borderColor: colors.limeBright,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ShieldCheck size={30} color={colors.limeBright} />
          </View>
          <View style={{ flex: 1 }}>
            <Txt size={22} weight={800} color={colors.white}>
              {t('পরিস্থিতি স্বাভাবিক')}
            </Txt>
            <Txt size={14} color="rgba(255,255,255,0.75)">
              {t('৬টি বিষয়ের ৫টিতে কোনো ঝুঁকি নেই · ১২ মিনিট আগে')}
            </Txt>
          </View>
        </View>
      </View>

      <Pad gap={12}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {riskTopics.map((r) => {
            const Icon = icons[r.icon];
            const warn = r.status === 'warn';
            const valueColor = warn ? colors.warnText : r.status === 'ok' ? colors.okText : colors.text2;
            return (
              <Card key={r.key} tone={warn ? 'warn' : 'white'} style={{ flexBasis: '47%', flexGrow: 1, gap: 10, minHeight: 150 }}>
                <View
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 20,
                    backgroundColor: warn ? colors.warn : r.status === 'ok' ? colors.okTint : colors.paper,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Icon size={20} color={colors.ink} />
                </View>
                <View>
                  <Txt size={16} weight={700}>
                    {t(r.title)}
                  </Txt>
                  <Txt size={14} weight={600} color={valueColor}>
                    {t(r.value)}
                  </Txt>
                </View>
              </Card>
            );
          })}
        </View>

        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: colors.limeTint,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Bell size={20} color={colors.ink} />
          </View>
          <Txt size={16} weight={700} style={{ flex: 1 }}>
            {t('অবস্থানভিত্তিক জরুরি সতর্কতা')}
          </Txt>
          <Switch
            value={alerts}
            onValueChange={setAlerts}
            trackColor={{ true: colors.ink, false: colors.border }}
            thumbColor={alerts ? colors.lime : colors.white}
            accessibilityLabel={t('অবস্থানভিত্তিক জরুরি সতর্কতা')}
          />
        </Card>

        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Pressable
            onPress={() => router.push('/sos')}
            accessibilityRole="button"
            style={{
              flex: 1,
              minHeight: 56,
              borderRadius: radius.pill,
              backgroundColor: colors.red,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            }}
          >
            <Siren size={20} color={colors.white} />
            <Txt size={16} weight={700} color={colors.white}>
              SOS
            </Txt>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            style={{
              flex: 1,
              minHeight: 56,
              borderRadius: radius.pill,
              backgroundColor: colors.ink,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            }}
          >
            <PhoneCall size={20} color={colors.lime} />
            <Txt size={16} weight={700} color={colors.lime}>
              {t('জরুরি নম্বর')}
            </Txt>
          </Pressable>
        </View>
      </Pad>
    </TabScreen>
  );
}
