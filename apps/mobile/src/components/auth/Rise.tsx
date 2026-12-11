/** Staggered entrance: fades up 18px. Remount (change `key`) to replay. */
import { useEffect, useState, type ReactNode } from 'react';
import { Animated, type StyleProp, type ViewStyle } from 'react-native';

import { EASE, useReduceMotion } from './motion';

export function Rise({ delay = 0, style, children }: { delay?: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const [v] = useState(() => new Animated.Value(0));
  const reduce = useReduceMotion();
  useEffect(() => {
    if (reduce) return void v.setValue(1);
    const a = Animated.timing(v, { toValue: 1, duration: 560, delay, easing: EASE, useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [v, delay, reduce]);
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: v,
          transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}
