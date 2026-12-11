/**
 * Slide-to-act control (onboarding "next", SOS "send").
 * Handoff §2 Motion: drag the knob right; release past 80% to confirm,
 * otherwise it springs back. Never fires on a tap.
 */
import type { LucideIcon } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { AccessibilityInfo, Animated, PanResponder, View, type LayoutChangeEvent } from 'react-native';

import { colors, radius } from '@/theme/tokens';

import { Txt } from './Txt';

const KNOB = 64;
const PAD = 6;
const THRESHOLD = 0.8;

type Props = {
  label: string;
  icon: LucideIcon;
  onConfirm: () => void;
  tone?: 'dark' | 'light';
  knobColor?: string;
};

export function SlideToConfirm({ label, icon: Icon, onConfirm, tone = 'dark', knobColor = colors.red }: Props) {
  const [x] = useState(() => new Animated.Value(0));
  const [track, setTrack] = useState(0);
  const max = Math.max(0, track - KNOB - PAD * 2);

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 4,
        onPanResponderTerminationRequest: () => false,
        onPanResponderMove: (_, g) => x.setValue(Math.min(Math.max(g.dx, 0), max)),
        onPanResponderRelease: (_, g) => {
          if (max > 0 && g.dx >= max * THRESHOLD) {
            Animated.timing(x, { toValue: max, duration: 120, useNativeDriver: true }).start(() => {
              onConfirm();
              x.setValue(0);
            });
          } else {
            Animated.spring(x, { toValue: 0, useNativeDriver: true, bounciness: 8 }).start();
          }
        },
        onPanResponderTerminate: () => Animated.spring(x, { toValue: 0, useNativeDriver: true }).start(),
      }),
    [x, max, onConfirm],
  );

  const labelOpacity = x.interpolate({ inputRange: [0, Math.max(1, max * 0.6)], outputRange: [1, 0], extrapolate: 'clamp' });
  const dark = tone === 'dark';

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
      style={{
        height: KNOB + PAD * 2,
        borderRadius: radius.pill,
        backgroundColor: dark ? colors.darkRaised : colors.white,
        borderWidth: dark ? 0 : 2,
        borderColor: colors.border,
        justifyContent: 'center',
      }}
    >
      <Animated.View style={{ position: 'absolute', left: KNOB + PAD, right: 0, opacity: labelOpacity }}>
        <Txt size={18} weight={700} align="center" color={dark ? colors.text5 : colors.text2}>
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
          backgroundColor: knobColor,
          alignItems: 'center',
          justifyContent: 'center',
          transform: [{ translateX: x }],
          shadowColor: knobColor,
          shadowOpacity: 0.5,
          shadowRadius: 14,
          shadowOffset: { width: 0, height: 0 },
          elevation: 6,
        }}
      >
        <Icon size={26} color={knobColor === colors.red ? colors.white : colors.ink} strokeWidth={2.2} />
      </Animated.View>
    </View>
  );
}
