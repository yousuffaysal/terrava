import type { ReactNode } from 'react';
import { ScrollView, View, type ScrollViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, space } from '@/theme/tokens';

import { NAV_HEIGHT } from './BottomNav';

/** Scrollable tab screen: safe-area top, side padding, room for the floating nav. */
export function TabScreen({
  children,
  bg = colors.paper,
  padTop = true,
  ...scroll
}: { children: ReactNode; bg?: string; padTop?: boolean } & ScrollViewProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: bg }}>
      <ScrollView
        {...scroll}
        contentContainerStyle={{
          paddingTop: padTop ? insets.top + space.screenTop : 0,
          // leave room for the floating dock (bar + assistant tower)
          paddingBottom: NAV_HEIGHT + 28,
          gap: space.section,
        }}
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
    </View>
  );
}

/** Horizontal padding wrapper for screen sections. */
export function Pad({ children, gap = space.gap }: { children: ReactNode; gap?: number }) {
  return <View style={{ paddingHorizontal: space.screenX, gap }}>{children}</View>;
}
