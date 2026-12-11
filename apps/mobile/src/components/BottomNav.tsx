import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Briefcase, Compass, House, Shield, User, type LucideIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useT } from '@/i18n';
import { colors, radius } from '@/theme/tokens';

import { Txt } from './Txt';

/** Route name → icon and Bangla label (Handoff §2 Bottom navigation). */
export const TABS: Record<string, { icon: LucideIcon; label: string }> = {
  index: { icon: House, label: 'হোম' },
  explore: { icon: Compass, label: 'এক্সপ্লোর' },
  trips: { icon: Briefcase, label: 'ট্রিপ' },
  safety: { icon: Shield, label: 'নিরাপত্তা' },
  profile: { icon: User, label: 'প্রোফাইল' },
};

export const NAV_HEIGHT = 76;

export function BottomNav({ state, navigateToTab }: BottomTabBarProps) {
  const { t } = useT();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        position: 'absolute',
        left: 12,
        right: 12,
        bottom: Math.max(insets.bottom - 6, 10),
        height: NAV_HEIGHT,
        borderRadius: radius.panel,
        backgroundColor: colors.ink,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 6,
      }}
    >
      {state.routes.map((route, index) => {
        const tab = TABS[route.name];
        if (!tab) return null;
        const focused = state.index === index;
        const Icon = tab.icon;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={t(tab.label)}
            onPress={() => {
              if (!focused) navigateToTab(route.key);
            }}
            style={{
              flex: 1,
              height: 62,
              borderRadius: 30,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 2,
              backgroundColor: focused ? colors.teal : 'transparent',
            }}
          >
            <Icon size={22} color={focused ? colors.lime : colors.text5} strokeWidth={2} />
            <Txt size={12} weight={700} color={focused ? colors.lime : colors.text5} numberOfLines={1}>
              {t(tab.label)}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}
