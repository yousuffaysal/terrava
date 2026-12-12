/** Form pieces shared by the profile editor and the share card builder (design language: raised inputs, ink chips). */
import { type LucideIcon } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, TextInput, View, type TextInputProps } from 'react-native';

import { Txt } from '@/components/Txt';
import { useT } from '@/i18n';
import { uiFont } from '@/theme/fonts';
import { colors } from '@/theme/tokens';

export function Section({ title, icon, note, children }: { title: string; icon?: ReactNode; note?: string; children: ReactNode }) {
  return (
    <View style={{ gap: 12 }}>
      <View style={{ gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {icon}
          <Txt size={20} weight={800}>
            {title}
          </Txt>
        </View>
        {note ? (
          <Txt size={13.5} color={colors.text3}>
            {note}
          </Txt>
        ) : null}
      </View>
      {children}
    </View>
  );
}

export function Field({ label, hint, required, children }: { label: string; hint?: string; required?: boolean; children: ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Txt size={14.5} weight={700} color={colors.text2}>
          {required ? `${label} *` : label}
        </Txt>
        {hint ? (
          <Txt size={13} color={colors.text4}>
            {hint}
          </Txt>
        ) : null}
      </View>
      {children}
    </View>
  );
}

export function Input({ style, ...props }: TextInputProps) {
  const { lang } = useT();
  const [focus, setFocus] = useState(false);
  return (
    <TextInput
      placeholderTextColor={colors.text4}
      {...props}
      onFocus={(e) => {
        setFocus(true);
        props.onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocus(false);
        props.onBlur?.(e);
      }}
      style={[
        {
          minHeight: 56,
          borderRadius: 18,
          borderWidth: 2,
          borderBottomWidth: 4,
          borderColor: focus ? colors.outline : colors.border,
          backgroundColor: colors.surface,
          paddingHorizontal: 16,
          fontSize: 16.5,
          fontFamily: uiFont(lang, 600),
          color: colors.text,
        },
        style,
      ]}
    />
  );
}

export function ChipButton({ label, active, onPress, small, icon: Icon }: { label: string; active: boolean; onPress: () => void; small?: boolean; icon?: LucideIcon }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={({ pressed }) => ({
        height: small ? 40 : 46,
        paddingHorizontal: small ? 14 : 16,
        borderRadius: 23,
        justifyContent: 'center',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: active ? colors.ink : colors.surface,
        borderWidth: 2,
        borderBottomWidth: active ? 2 : 4,
        borderColor: active ? colors.ink : colors.border,
        transform: [{ scale: pressed ? 0.95 : 1 }],
      })}
    >
      {Icon ? <Icon size={17} color={active ? colors.lime : colors.teal} strokeWidth={2.2} /> : null}
      <Txt size={small ? 14.5 : 15.5} weight={700} color={active ? colors.lime : colors.text}>
        {label}
      </Txt>
    </Pressable>
  );
}
