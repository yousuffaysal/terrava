/** Two-way toggle with a sliding ink pill: "সাইন ইন" / "নতুন অ্যাকাউন্ট". */
import { useEffect, useState } from 'react';
import { Animated, Pressable, View, type LayoutChangeEvent } from 'react-native';

import { Txt } from '@/components/Txt';
import { colors } from '@/theme/tokens';

import { useReduceMotion } from './motion';

export type AuthMode = 'signin' | 'create';

export function ModeSwitch({ mode, onChange, labels }: { mode: AuthMode; onChange: (m: AuthMode) => void; labels: [string, string] }) {
  const [w, setW] = useState(0);
  const [x] = useState(() => new Animated.Value(mode === 'create' ? 1 : 0));
  const reduce = useReduceMotion();
  useEffect(() => {
    const to = mode === 'create' ? 1 : 0;
    if (reduce) return void x.setValue(to);
    const a = Animated.spring(x, { toValue: to, useNativeDriver: true, speed: 16, bounciness: 7 });
    a.start();
    return () => a.stop();
  }, [mode, x, reduce]);
  const half = (w - 12) / 2;
  return (
    <View
      onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}
      accessibilityRole="tablist"
      style={{
        height: 58,
        borderRadius: 22,
        backgroundColor: colors.surface,
        borderWidth: 2,
        borderBottomWidth: 5,
        borderColor: colors.border,
        padding: 4,
        flexDirection: 'row',
      }}
    >
      {w > 0 ? (
        <Animated.View
          style={{
            position: 'absolute',
            left: 4,
            top: 4,
            bottom: 4,
            width: half,
            borderRadius: 17,
            backgroundColor: colors.ink,
            transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, half] }) }],
          }}
        />
      ) : null}
      {(['signin', 'create'] as const).map((m, i) => {
        const on = mode === m;
        return (
          <Pressable
            key={m}
            onPress={() => onChange(m)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
          >
            <Txt size={16} weight={700} color={on ? colors.lime : colors.text2}>
              {labels[i]}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}
