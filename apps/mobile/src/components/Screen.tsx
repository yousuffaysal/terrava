import { router } from 'expo-router';
import { Bot } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, View, type ScrollViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useT } from '@/i18n';
import { colors, space } from '@/theme/tokens';

import { NAV_HEIGHT } from './BottomNav';
import { Txt } from './Txt';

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
          // leave room for the floating nav and the assistant button above it
          paddingBottom: NAV_HEIGHT + insets.bottom + 110,
          gap: space.section,
        }}
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
      <AssistantFab />
    </View>
  );
}

/** Horizontal padding wrapper for screen sections. */
export function Pad({ children, gap = space.gap }: { children: ReactNode; gap?: number }) {
  return <View style={{ paddingHorizontal: space.screenX, gap }}>{children}</View>;
}

/** Floating "কিছু জানতে চান?" assistant entry (Handoff S04). */
export function AssistantFab({ withBubble }: { withBubble?: boolean }) {
  const { t } = useT();
  const insets = useSafeAreaInsets();
  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        right: 16,
        bottom: NAV_HEIGHT + Math.max(insets.bottom - 6, 10) + 12,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
      }}
    >
      {withBubble ? (
        <View
          style={{
            backgroundColor: colors.white,
            borderWidth: 2,
            borderColor: colors.ink,
            borderRadius: 16,
            paddingHorizontal: 12,
            paddingVertical: 4,
          }}
        >
          <Txt size={14} weight={700}>
            {t('কিছু জানতে চান?')}
          </Txt>
        </View>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('কিছু জানতে চান?')}
        onPress={() => router.push('/assistant')}
        style={({ pressed }) => ({
          width: 64,
          height: 64,
          borderRadius: 20,
          backgroundColor: colors.limeBright,
          borderWidth: 4,
          borderColor: colors.ink,
          alignItems: 'center',
          justifyContent: 'center',
          transform: [{ scale: pressed ? 0.94 : 1 }],
        })}
      >
        <Bot size={30} color={colors.ink} strokeWidth={2.2} />
        <View
          style={{
            position: 'absolute',
            top: -4,
            right: -4,
            width: 14,
            height: 14,
            borderRadius: 7,
            backgroundColor: '#2BB673',
            borderWidth: 2,
            borderColor: colors.white,
          }}
        />
      </Pressable>
    </View>
  );
}
