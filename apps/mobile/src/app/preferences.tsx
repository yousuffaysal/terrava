/** S03 Preferences: interests (multi-select tiles) + who you travel with. Feeds "For you" and the planner. */
import { router } from 'expo-router';
import { Check, Coffee, Landmark, Leaf, Mountain, Soup, Waves, type LucideIcon } from 'lucide-react-native';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Txt } from '@/components/Txt';
import { useT } from '@/i18n';
import { COMPANIONS, INTERESTS, usePrefs } from '@/store/prefs';
import { colors, radius, space } from '@/theme/tokens';

const ICONS: Record<(typeof INTERESTS)[number]['icon'], LucideIcon> = { Mountain, Waves, Leaf, Landmark, Coffee, Soup };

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
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 24, paddingHorizontal: space.screenX, paddingBottom: 140, gap: 18 }}>
        <View style={{ gap: 4 }}>
          <Txt size={30} weight={800}>
            {t('কোন ধরনের ভ্রমণ ভালো লাগে?')}
          </Txt>
          <Txt size={15} color={colors.text2}>
            {t('যতগুলো খুশি বেছে নিন। পরে বদলানো যাবে।')}
          </Txt>
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {INTERESTS.map((it) => {
            const on = interests.includes(it.key);
            const Icon = ICONS[it.icon];
            return (
              <Pressable
                key={it.key}
                onPress={() => toggleInterest(it.key)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                style={({ pressed }) => ({
                  flexBasis: '47%',
                  flexGrow: 1,
                  height: 120,
                  borderRadius: radius.lg,
                  padding: 16,
                  justifyContent: 'space-between',
                  backgroundColor: on ? colors.ink : colors.white,
                  borderWidth: 2,
                  borderBottomWidth: 6,
                  borderColor: on ? colors.ink : colors.border,
                  transform: [{ scale: pressed ? 0.97 : 1 }],
                })}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Icon size={28} color={on ? colors.lime : colors.ink} />
                  {on ? (
                    <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' }}>
                      <Check size={16} color={colors.ink} strokeWidth={3} />
                    </View>
                  ) : null}
                </View>
                <Txt size={17} weight={700} color={on ? colors.white : colors.ink}>
                  {t(it.label)}
                </Txt>
              </Pressable>
            );
          })}
        </View>

        <Txt size={20} weight={800} style={{ marginTop: 8 }}>
          {t('সাধারণত কার সাথে যান?')}
        </Txt>
        <View style={{ flexDirection: 'row', backgroundColor: colors.white, borderRadius: radius.lg, padding: 6, gap: 6 }}>
          {COMPANIONS.map((c) => {
            const on = companions === c.key;
            return (
              <Pressable
                key={c.key}
                onPress={() => setCompanions(c.key)}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                style={{ flex: 1, height: 52, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.lime : 'transparent' }}
              >
                <Txt size={16} weight={700}>
                  {t(c.label)}
                </Txt>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      <View style={{ position: 'absolute', left: space.screenX, right: space.screenX, bottom: insets.bottom + 16 }}>
        <Pressable
          onPress={done}
          accessibilityRole="button"
          style={({ pressed }) => ({
            height: 62,
            borderRadius: 24,
            backgroundColor: colors.ink,
            borderBottomWidth: 5,
            borderBottomColor: '#000',
            alignItems: 'center',
            justifyContent: 'center',
            transform: [{ scale: pressed ? 0.98 : 1 }],
          })}
        >
          <Txt size={18} weight={800} color={colors.white}>
            {t('চালিয়ে যান')}
          </Txt>
        </Pressable>
      </View>
    </View>
  );
}
