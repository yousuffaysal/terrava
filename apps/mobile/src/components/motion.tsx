/**
 * Ambient motion from the design's ambient(): floating cards ([data-fl]),
 * nudging arrows ([data-nudge]) and pulsing rings ([data-pulse]). All loops
 * run on the native driver and stop when reduce-motion is on.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, type StyleProp, type ViewStyle } from 'react-native';

function useReduceMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduce);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => sub.remove();
  }, []);
  return reduce;
}

function useLoop(duration: number, delay = 0, easing = Easing.inOut(Easing.ease)) {
  const [v] = useState(() => new Animated.Value(0));
  const reduce = useReduceMotion();
  useEffect(() => {
    if (reduce) {
      v.setValue(0);
      return;
    }
    const loop = Animated.loop(Animated.timing(v, { toValue: 1, duration, delay, easing, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [v, duration, delay, easing, reduce]);
  return v;
}

/** Card that bobs 10px up and down (design: 3200ms + 450ms per item). */
export function Float({ index = 0, style, children }: { index?: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const v = useLoop(3200 + index * 450);
  const translateY = v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -10, 0] });
  return <Animated.View style={[style, { transform: [...flatTransform(style), { translateY }] }]}>{children}</Animated.View>;
}

/** Arrow that nudges 5px right, 1500ms. */
export function Nudge({ children }: { children: ReactNode }) {
  const v = useLoop(1500);
  const translateX = v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 5, 0] });
  return <Animated.View style={{ transform: [{ translateX }] }}>{children}</Animated.View>;
}

/** Ring that grows from 0.85 to 1.7 while fading out, 2400ms. */
export function Pulse({ index = 0, style }: { index?: number; style: StyleProp<ViewStyle> }) {
  const v = useLoop(2400, index * 800, Easing.bezier(0.2, 0.6, 0.3, 1));
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        style,
        {
          opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] }),
          transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1.7] }) }],
        },
      ]}
    />
  );
}

// Keep a static rotate/scale from the caller's style when we add translateY.
function flatTransform(style: StyleProp<ViewStyle>) {
  const flat = Array.isArray(style) ? Object.assign({}, ...style.filter(Boolean)) : (style as ViewStyle | undefined);
  return (flat?.transform as ViewStyle['transform'] & object[]) ?? [];
}
