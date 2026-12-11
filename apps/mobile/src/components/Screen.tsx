import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, View, type HostInstance, type ScrollViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, space } from '@/theme/tokens';

import { NAV_HEIGHT } from './BottomNav';
import { RevealController, RevealProvider } from './Reveal';

/**
 * Scrollable tab screen: safe-area top, room for the floating dock, scroll
 * reveals for any <Reveal> inside. With `header`, that header sticks to the top
 * on a translucent background and gains a soft shadow once the page scrolls.
 */
export function TabScreen({
  children,
  bg = colors.paper,
  padTop = true,
  header,
  headerBg,
  gap = space.section,
  ...scroll
}: {
  children: ReactNode;
  bg?: string;
  padTop?: boolean;
  header?: ReactNode;
  /** Sticky header background; defaults to the page colour at 90%. */
  headerBg?: string;
  gap?: number;
} & ScrollViewProps) {
  const insets = useSafeAreaInsets();
  const [reveal] = useState(() => new RevealController());
  const content = useRef<HostInstance>(null);
  useEffect(() => {
    reveal.setRoot(() => content.current);
  }, [reveal]);
  const [raised, setRaised] = useState(false);

  return (
    <View style={{ flex: 1, backgroundColor: bg }}>
      <RevealProvider value={reveal}>
        <ScrollView
          {...scroll}
          stickyHeaderIndices={header ? [0] : undefined}
          scrollEventThrottle={16}
          onLayout={(e) => {
            reveal.onViewport(e.nativeEvent.layout.height);
            scroll.onLayout?.(e);
          }}
          onScroll={(e) => {
            const y = e.nativeEvent.contentOffset.y;
            reveal.onScroll(y);
            if (header && y > 8 !== raised) setRaised(y > 8);
            scroll.onScroll?.(e);
          }}
          showsVerticalScrollIndicator={false}
        >
          {header ? (
            <View
              style={{
                paddingTop: insets.top + 8,
                paddingHorizontal: space.screenX,
                paddingBottom: 12,
                backgroundColor: headerBg ?? `${bg}E6`,
                zIndex: 5,
                shadowColor: colors.ink,
                shadowOpacity: raised ? 0.08 : 0,
                shadowRadius: 24,
                shadowOffset: { width: 0, height: 10 },
                elevation: raised ? 6 : 0,
              }}
            >
              {header}
            </View>
          ) : null}
          <View
            ref={content}
            onLayout={reveal.onContentLayout}
            style={{
              paddingTop: header ? 6 : padTop ? insets.top + space.screenTop : 0,
              // leave room for the floating dock (bar + assistant tower)
              paddingBottom: NAV_HEIGHT + 28,
              gap,
            }}
          >
            {children}
          </View>
        </ScrollView>
      </RevealProvider>
    </View>
  );
}

/** Horizontal padding wrapper for screen sections. */
export function Pad({ children, gap = space.gap, zIndex }: { children: ReactNode; gap?: number; zIndex?: number }) {
  return <View style={{ paddingHorizontal: space.screenX, gap, zIndex }}>{children}</View>;
}
