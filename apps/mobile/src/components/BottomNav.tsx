/**
 * Bottom dock, matched to `TERRAVA App v3.dc.html` (S04): one dark shape made
 * of a 72px bar and a raised "tower" over the last tab holding the lime
 * assistant robot, joined by a concave corner; drop shadow
 * 0 14px 22px rgba(20,21,24,.3).
 *
 * Liquid tab pill: tap a tab and the teal pill flows there (the leading edge
 * springs ahead, the trailing edge follows, so it stretches and settles).
 * Press and drag along the bar and the pill follows your finger, lighting
 * each tab it passes; release to switch to the tab under it.
 */
import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import { Animated, PanResponder, Pressable, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useT } from '@/i18n';
import { colors } from '@/theme/tokens';

import { NavExploreIcon, NavHomeIcon, NavProfileIcon, NavSafetyIcon, NavTripIcon } from './icons';
import { Robot } from './Robot';
import { Txt } from './Txt';

type IconC = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

/** Route name → icon and Bangla label (Handoff §2 Bottom navigation). */
export const TABS: Record<string, { icon: IconC; label: string }> = {
  index: { icon: NavHomeIcon, label: 'হোম' },
  explore: { icon: NavExploreIcon, label: 'এক্সপ্লোর' },
  trips: { icon: NavTripIcon, label: 'ট্রিপ' },
  safety: { icon: NavSafetyIcon, label: 'নিরাপত্তা' },
  profile: { icon: NavProfileIcon, label: 'প্রোফাইল' },
};

const BAR = 72;
const DOCK = 144;
const PAD = 7;
const GAP = 4;
const SIDE = 12;
const BOTTOM = 12;
/** Height of the dock including its bottom offset; screens pad by this. */
export const NAV_HEIGHT = DOCK + BOTTOM;

function dockPath(w: number, tower: number) {
  const top = DOCK - BAR;
  return [
    `M0 ${top + 28}`,
    `A28 28 0 0 1 28 ${top}`,
    `L${w - tower - 20} ${top}`,
    `A20 20 0 0 0 ${w - tower} ${top - 20}`,
    `L${w - tower} 28`,
    `A28 28 0 0 1 ${w - tower + 28} 0`,
    `L${w - 28} 0`,
    `A28 28 0 0 1 ${w} 28`,
    `L${w} ${DOCK - 36}`,
    `A36 36 0 0 1 ${w - 36} ${DOCK}`,
    `L36 ${DOCK}`,
    `A36 36 0 0 1 0 ${DOCK - 36}`,
    'Z',
  ].join(' ');
}

export function BottomNav({ state, navigateToTab }: BottomTabBarProps) {
  const { t } = useT();
  const { width } = useWindowDimensions();
  const routes = state.routes.filter((r) => TABS[r.name]);
  const n = routes.length;
  const w = width - SIDE * 2;
  const grid = w - PAD * 2;
  const col = (grid - GAP * (n - 1)) / n;
  const tower = col + PAD * 2;
  const xOf = (i: number) => i * (col + GAP);

  const focusedIndex = routes.findIndex((r) => r.key === state.routes[state.index]?.key);
  const [left] = useState(() => new Animated.Value(xOf(Math.max(0, focusedIndex))));
  const [right] = useState(() => new Animated.Value(xOf(Math.max(0, focusedIndex)) + col));
  const [squash] = useState(() => new Animated.Value(1));
  const [hover, setHover] = useState<number | null>(null);
  const lastIndex = useRef(focusedIndex);
  const lit = hover ?? focusedIndex;

  // Flow the pill to the focused tab: leading edge fast, trailing edge soft.
  const flowTo = (i: number, from: number) => {
    const goingRight = i >= from;
    const fast = { stiffness: 420, damping: 32, mass: 0.9, useNativeDriver: false };
    const soft = { stiffness: 170, damping: 22, mass: 1, useNativeDriver: false };
    Animated.parallel([
      Animated.spring(left, { toValue: xOf(i), ...(goingRight ? soft : fast) }),
      Animated.spring(right, { toValue: xOf(i) + col, ...(goingRight ? fast : soft) }),
      Animated.spring(squash, { toValue: 1, stiffness: 300, damping: 14, useNativeDriver: false }),
    ]).start();
  };

  useEffect(() => {
    if (focusedIndex < 0) return;
    flowTo(focusedIndex, lastIndex.current);
    lastIndex.current = focusedIndex;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusedIndex, col]);

  const indexAt = (x: number) => Math.max(0, Math.min(n - 1, Math.floor((x - PAD + GAP / 2) / (col + GAP))));

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (e) => {
          setHover(indexAt(e.nativeEvent.locationX));
          Animated.spring(squash, { toValue: 0.9, stiffness: 400, damping: 18, useNativeDriver: false }).start();
        },
        onPanResponderMove: (e, g) => {
          if (Math.abs(g.dx) < 6) return;
          const x = e.nativeEvent.locationX - PAD;
          const l = Math.max(0, Math.min(grid - col, x - col / 2));
          Animated.spring(left, { toValue: l, stiffness: 500, damping: 34, useNativeDriver: false }).start();
          Animated.spring(right, { toValue: l + col, stiffness: 380, damping: 30, useNativeDriver: false }).start();
          setHover(indexAt(e.nativeEvent.locationX));
        },
        onPanResponderRelease: (e) => {
          const i = indexAt(e.nativeEvent.locationX);
          setHover(null);
          const route = routes[i];
          if (route && i !== focusedIndex) navigateToTab(route.key);
          else flowTo(focusedIndex, i);
        },
        onPanResponderTerminate: () => {
          setHover(null);
          flowTo(focusedIndex, focusedIndex);
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [col, grid, n, focusedIndex, routes],
  );

  const onHome = routes[focusedIndex]?.name === 'index';

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        left: SIDE,
        right: SIDE,
        bottom: BOTTOM,
        height: DOCK,
        shadowColor: colors.ink,
        shadowOpacity: 0.3,
        shadowRadius: 22,
        shadowOffset: { width: 0, height: 14 },
      }}
    >
      <Svg width={w} height={DOCK} style={{ position: 'absolute' }} pointerEvents="none">
        <Path d={dockPath(w, tower)} fill={colors.ink} />
      </Svg>

      {onHome ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            right: tower + 10,
            top: 16,
            backgroundColor: colors.white,
            borderWidth: 2,
            borderBottomWidth: 4,
            borderColor: colors.ink,
            borderTopLeftRadius: 14,
            borderTopRightRadius: 14,
            borderBottomLeftRadius: 14,
            borderBottomRightRadius: 4,
            paddingHorizontal: 11,
            paddingVertical: 3,
          }}
        >
          <Txt size={13} weight={700} numberOfLines={1}>
            {t('কিছু জানতে চান?')}
          </Txt>
        </View>
      ) : null}

      <Pressable
        onPress={() => router.push('/assistant')}
        accessibilityRole="button"
        accessibilityLabel={t('কিছু জানতে চান?')}
        style={{ position: 'absolute', right: (tower - 58) / 2, top: 11 }}
      >
        {({ pressed }) => (
          <View style={{ width: 58, height: 62 }}>
            <View style={{ position: 'absolute', top: 4, width: 58, height: 58, borderRadius: 20, backgroundColor: colors.limeOlive }} />
            <View
              style={{
                position: 'absolute',
                top: pressed ? 3 : 0,
                width: 58,
                height: 58,
                borderRadius: 20,
                backgroundColor: colors.limeBright,
                borderTopWidth: 2,
                borderTopColor: 'rgba(255,255,255,0.55)',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Robot size={34} />
              <View style={{ position: 'absolute', right: -3, top: -3, width: 12, height: 12, borderRadius: 6, backgroundColor: '#2BD67B', borderWidth: 2.5, borderColor: colors.ink }} />
            </View>
          </View>
        )}
      </Pressable>

      {/* Tab row */}
      <View
        {...responder.panHandlers}
        accessibilityRole="tablist"
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: BAR, padding: PAD }}
      >
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: PAD,
            bottom: PAD,
            left: Animated.add(left, PAD),
            width: Animated.subtract(right, left),
            borderRadius: 22,
            backgroundColor: colors.teal,
            transform: [{ scaleY: squash }],
          }}
        />
        <View style={{ flex: 1, flexDirection: 'row', gap: GAP }} pointerEvents="box-none">
          {routes.map((route, i) => {
            const tab = TABS[route.name];
            const Icon = tab.icon;
            const on = lit === i;
            return (
              <View
                key={route.key}
                accessible
                accessibilityRole="tab"
                accessibilityState={{ selected: focusedIndex === i }}
                accessibilityLabel={t(tab.label)}
                accessibilityActions={[{ name: 'activate' }]}
                onAccessibilityAction={() => navigateToTab(route.key)}
                style={{ width: col, alignItems: 'center', justifyContent: 'center', gap: 2 }}
              >
                <Icon size={22} color={on ? colors.limeBright : colors.text5} strokeWidth={2} />
                <Txt size={13} weight={on ? 700 : 600} color={on ? colors.limeBright : colors.text5} numberOfLines={1}>
                  {t(tab.label)}
                </Txt>
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
}
