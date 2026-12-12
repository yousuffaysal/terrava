/**
 * S03 Preferences, matched to `TERRAVA App v3.dc.html` #S03: back button and
 * teal progress bar, 2×3 interest tiles (selected = lime tint, olive border,
 * lime icon circle and a black check), a segmented "who with" control, and
 * the teal 3D continue button. Saved to user_preferences when signed in.
 */
import { router } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackIcon, CheckIcon, INTEREST_ICONS, INTEREST_TINTS } from '@/components/icons';
import { Txt } from '@/components/Txt';
import { Button3D } from '@/components/ui';
import { useT } from '@/i18n';
import { COMPANIONS, INTERESTS, usePrefs } from '@/store/prefs';
import { colors, themed } from '@/theme/tokens';

/** Interest circles at night: the same hues, deep instead of pastel. */
const DARK_TINTS: Record<keyof typeof INTEREST_TINTS, string> = { hills: '#2E3D1C', sea: '#123047', nature: '#123825', history: '#3D3014', tea: '#2E3D1C', food: '#42291A' };

export default function Preferences() {
  const { t } = useT();
  const insets = useSafeAreaInsets();
  const { interests, companions, toggleInterest, setCompanions, finishOnboarding, onboarded } = usePrefs();

  const done = () => {
    finishOnboarding();
    if (onboarded && router.canGoBack()) router.back();
    else router.replace('/');
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 22, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/onboarding'))}
          accessibilityRole="button"
          accessibilityLabel={t('ফিরে যান')}
          style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.94 : 1 }] })}
        >
          <BackIcon size={22} color={colors.text} strokeWidth={2.2} />
        </Pressable>
        <View style={{ flex: 1, height: 14, borderRadius: 99, backgroundColor: themed('#E1DFD7', '#1C352E'), overflow: 'hidden' }}>
          <View style={{ height: '100%', width: onboarded ? '100%' : '66%', borderRadius: 99, backgroundColor: colors.teal, overflow: 'hidden' }}>
            <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 4, backgroundColor: 'rgba(0,0,0,0.1)' }} />
          </View>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ paddingTop: 20, paddingHorizontal: 22, paddingBottom: 150, gap: 18 }}>
        <View style={{ gap: 6 }}>
          <Txt size={31} weight={700} style={{ lineHeight: 40 }}>
            {t('কোন ধরনের ভ্রমণ ভালো লাগে?')}
          </Txt>
          <Txt size={17} color={colors.text2}>
            {t('যতগুলো খুশি বেছে নিন। পরে বদলানো যাবে।')}
          </Txt>
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {INTERESTS.map((it) => {
            const on = interests.includes(it.key);
            const Icon = INTEREST_ICONS[it.key];
            return (
              <Pressable
                key={it.key}
                onPress={() => toggleInterest(it.key)}
                accessibilityRole="checkbox"
                accessibilityLabel={t(it.label)}
                accessibilityState={{ checked: on }}
                style={({ pressed }) => ({
                  width: '48.2%',
                  flexGrow: 1,
                  height: 112,
                  borderRadius: 24,
                  padding: 16,
                  justifyContent: 'space-between',
                  backgroundColor: on ? themed('#EEF7C9', '#2A3A1C') : colors.surface,
                  borderWidth: 2,
                  borderBottomWidth: 5,
                  borderColor: on ? colors.limeDark : colors.border,
                  transform: [{ translateY: pressed ? 2 : 0 }],
                })}
              >
                <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: on ? colors.lime : themed(INTEREST_TINTS[it.key], DARK_TINTS[it.key]), alignItems: 'center', justifyContent: 'center' }}>
                  <Icon size={24} color={on ? colors.ink : colors.text} />
                </View>
                <Txt color={colors.text} size={18} weight={700} numberOfLines={1} style={{ lineHeight: 22 }}>
                  {t(it.label)}
                </Txt>
                {on ? (
                  <View style={{ position: 'absolute', right: 14, top: 14, width: 30, height: 30, borderRadius: 15, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}>
                    <CheckIcon size={18} color={colors.lime} strokeWidth={2.6} />
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>

        <View style={{ gap: 10 }}>
          <Txt size={18} weight={700}>
            {t('সাধারণত কার সাথে যান?')}
          </Txt>
          <View style={{ flexDirection: 'row', gap: 6, backgroundColor: themed('#E9E7E0', '#1C352E'), borderRadius: 20, padding: 5 }}>
            {COMPANIONS.map((c) => {
              const on = companions === c.key;
              return (
                <Pressable
                  key={c.key}
                  onPress={() => setCompanions(c.key)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  style={{
                    flex: 1,
                    height: 48,
                    borderRadius: 16,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: on ? colors.surface : 'transparent',
                    shadowColor: themed('#D3D0C6', '#05100D'),
                    shadowOpacity: on ? 1 : 0,
                    shadowRadius: 0,
                    shadowOffset: { width: 0, height: 3 },
                    elevation: on ? 2 : 0,
                  }}
                >
                  <Txt size={17} weight={600}>
                    {t(c.label)}
                  </Txt>
                </Pressable>
              );
            })}
          </View>
        </View>
      </ScrollView>

      <View style={{ position: 'absolute', left: 22, right: 22, bottom: Math.max(insets.bottom, 34) + 12 }}>
        <Button3D label={t('চালিয়ে যান')} onPress={done} tone="teal" />
      </View>
    </View>
  );
}
