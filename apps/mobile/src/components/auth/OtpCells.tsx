/**
 * Six code cells driven by one hidden TextInput (keeps iOS/Android one-time-code
 * autofill and paste). Each digit pops in, the active cell shows a blinking
 * caret, a wrong code shakes the row, and success turns the cells lime one by one.
 */
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Animated, Easing, Pressable, TextInput, View } from 'react-native';

import { Txt } from '@/components/Txt';
import { colors } from '@/theme/tokens';

import { useReduceMotion } from './motion';

const N = 6;

export function OtpCells({
  value,
  onChange,
  shake,
  success,
  disabled,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  /** Bump to shake the row. */
  shake: number;
  success: boolean;
  disabled?: boolean;
  label: string;
}) {
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const reduce = useReduceMotion();
  const [focused, setFocused] = useState(false);
  const [pops] = useState(() => Array.from({ length: N }, () => new Animated.Value(1)));
  const [sx] = useState(() => new Animated.Value(0));
  const [caret] = useState(() => new Animated.Value(1));
  const prev = useRef(value.length);

  // Pop the newly typed digit.
  useEffect(() => {
    const len = value.length;
    if (len > prev.current && !reduce) {
      const p = pops[len - 1];
      p.setValue(0.6);
      Animated.spring(p, { toValue: 1, useNativeDriver: true, speed: 22, bounciness: 14 }).start();
    }
    prev.current = len;
  }, [value, pops, reduce]);

  useEffect(() => {
    if (!shake || reduce) return;
    sx.setValue(0);
    Animated.sequence([14, -12, 9, -6, 3, 0].map((v) => Animated.timing(sx, { toValue: v, duration: 55, easing: Easing.linear, useNativeDriver: true }))).start();
  }, [shake, sx, reduce]);

  useEffect(() => {
    if (!success || reduce) return;
    Animated.stagger(
      70,
      pops.map((p) =>
        Animated.sequence([
          Animated.timing(p, { toValue: 1.16, duration: 120, useNativeDriver: true }),
          Animated.spring(p, { toValue: 1, useNativeDriver: true, speed: 20, bounciness: 10 }),
        ]),
      ),
    ).start();
  }, [success, pops, reduce]);

  useEffect(() => {
    if (reduce) return void caret.setValue(1);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(caret, { toValue: 0, duration: 450, delay: 300, useNativeDriver: true }),
        Animated.timing(caret, { toValue: 1, duration: 450, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [caret, reduce]);

  useEffect(() => {
    const id = setTimeout(() => input.current?.focus(), 450);
    return () => clearTimeout(id);
  }, []);

  return (
    <Pressable onPress={() => input.current?.focus()} accessible={false}>
      <Animated.View style={{ flexDirection: 'row', gap: 8, transform: [{ translateX: sx }] }}>
        {Array.from({ length: N }, (_, i) => {
          const ch = value[i];
          const active = focused && !success && i === Math.min(value.length, N - 1) && value.length < N;
          const bg = success ? colors.lime : ch ? colors.white : 'rgba(255,255,255,0.6)';
          const border = success ? colors.limeDark : active ? colors.teal : ch ? colors.ink : colors.borderStrong;
          return (
            <Animated.View
              key={i}
              style={{
                flex: 1,
                height: 64,
                borderRadius: 18,
                backgroundColor: bg,
                borderWidth: 2,
                borderBottomWidth: ch || success ? 5 : 2,
                borderColor: border,
                alignItems: 'center',
                justifyContent: 'center',
                transform: [{ scale: pops[i] }],
              }}
            >
              {ch ? (
                <Txt font="label" size={26} weight={800}>
                  {ch}
                </Txt>
              ) : active ? (
                <Animated.View style={{ width: 3, height: 26, borderRadius: 2, backgroundColor: colors.teal, opacity: caret }} />
              ) : (
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.borderStrong }} />
              )}
            </Animated.View>
          );
        })}
      </Animated.View>
      <TextInput
        ref={input}
        value={value}
        onChangeText={(v) => onChange(v.replace(/\D/g, '').slice(0, N))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={N}
        editable={!disabled}
        caretHidden
        accessibilityLabel={label}
        style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, opacity: 0.011, color: 'transparent', fontSize: 1 }}
      />
    </Pressable>
  );
}
