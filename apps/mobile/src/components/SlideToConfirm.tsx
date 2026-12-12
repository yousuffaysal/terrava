/**
 * Slide-to-act control, matched to the S02 onboarding and S10 SOS sliders in
 * `TERRAVA App v3.dc.html`: 72px pill track, 6px padding, 60px knob, a fill
 * that grows behind the knob, and a centred label that fades as you drag.
 * Release past 80% to confirm, otherwise it springs back. Never fires on a tap.
 */
import type { ComponentType } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, PanResponder, View, type LayoutChangeEvent } from 'react-native';

import { colors, live, themed } from '@/theme/tokens';

import { Txt } from './Txt';

const KNOB = 60;
const PAD = 6;
const THRESHOLD = 0.8;

export type SliderPalette = { track: string; fill: string; label: string; knob: string; icon: string; glow: string };

/** Dark on the light page; at night the track turns lime so it still reads on the dark page. */
export const SLIDER_ONBOARDING: SliderPalette = live(() => ({
  track: themed(colors.ink, colors.lime),
  fill: themed('#2E3226', '#B8CB2C'),
  label: themed('#8E9197', '#3A4A12'),
  knob: themed(colors.teal, colors.ink),
  icon: themed(colors.limeBright, colors.lime),
  glow: themed('rgba(205,232,74,0.35)', 'rgba(205,232,74,0.5)'),
}));

export const SLIDER_SOS: SliderPalette = {
  track: colors.darkRaised,
  fill: '#4A1D1F',
  label: '#9A9DA3',
  knob: colors.red,
  icon: colors.white,
  glow: 'rgba(229,72,77,0.45)',
};

type Props = {
  label: string;
  icon: ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  onConfirm: () => void;
  palette?: SliderPalette;
};

export function SlideToConfirm({ label, icon: Icon, onConfirm, palette = SLIDER_SOS }: Props) {
  const [x] = useState(() => new Animated.Value(0));
  const [track, setTrack] = useState(0);
  const max = Math.max(0, track - KNOB - PAD * 2);
  // Latest handler without rebuilding the responder mid-drag.
  const confirm = useRef(onConfirm);
  useEffect(() => {
    confirm.current = onConfirm;
  }, [onConfirm]);

  // The ref is read only inside the gesture callbacks, never during render.
  const responder = useMemo(
    () =>
      // eslint-disable-next-line react-hooks/refs
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 4,
        onPanResponderTerminationRequest: () => false,
        onPanResponderMove: (_, g) => x.setValue(Math.min(Math.max(g.dx, 0), max)),
        onPanResponderRelease: (_, g) => {
          if (max > 0 && g.dx >= max * THRESHOLD) {
            // Act straight away (an SOS call must not wait for an animation), then settle the knob.
            confirm.current();
            Animated.timing(x, { toValue: max, duration: 120, useNativeDriver: false }).start(() => {
              setTimeout(() => x.setValue(0), 600);
            });
          } else {
            Animated.spring(x, { toValue: 0, useNativeDriver: false, bounciness: 8 }).start();
          }
        },
        onPanResponderTerminate: () => Animated.spring(x, { toValue: 0, useNativeDriver: false }).start(),
      }),
    [x, max],
  );

  const labelOpacity = x.interpolate({ inputRange: [0, Math.max(1, max * 0.6)], outputRange: [1, 0], extrapolate: 'clamp' });

  return (
    <View
      onLayout={(e: LayoutChangeEvent) => setTrack(e.nativeEvent.layout.width)}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      // Screen-reader users can't drag: a deliberate double-tap action confirms instead.
      accessibilityActions={[{ name: 'activate', label }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'activate') {
          AccessibilityInfo.announceForAccessibility(label);
          onConfirm();
        }
      }}
      style={{ height: KNOB + PAD * 2, borderRadius: 999, backgroundColor: palette.track, overflow: 'hidden', justifyContent: 'center' }}
    >
      <Animated.View
        style={{
          position: 'absolute',
          left: PAD,
          top: PAD,
          bottom: PAD,
          borderRadius: 999,
          backgroundColor: palette.fill,
          width: Animated.add(x, KNOB),
        }}
      />
      <Animated.View style={{ position: 'absolute', left: 0, right: 0, paddingLeft: 58, opacity: labelOpacity }} pointerEvents="none">
        <Txt size={19} weight={600} align="center" color={palette.label} numberOfLines={1}>
          {label}
        </Txt>
      </Animated.View>
      <Animated.View
        {...responder.panHandlers}
        style={{
          position: 'absolute',
          left: PAD,
          width: KNOB,
          height: KNOB,
          borderRadius: KNOB / 2,
          backgroundColor: palette.knob,
          alignItems: 'center',
          justifyContent: 'center',
          transform: [{ translateX: x }],
          shadowColor: palette.glow,
          shadowOpacity: 1,
          shadowRadius: 18,
          shadowOffset: { width: 0, height: 6 },
          elevation: 6,
        }}
      >
        <Icon size={26} color={palette.icon} strokeWidth={2.4} />
      </Animated.View>
    </View>
  );
}
