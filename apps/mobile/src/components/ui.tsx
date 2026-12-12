/**
 * Small shared building blocks listed in Handoff §7:
 * IconButton, Card, StatusPill, SectionHeader, Chip, Avatar, AvatarStack.
 */
import { Image } from 'expo-image';
import type { LucideIcon } from 'lucide-react-native';
import { useState, type ComponentType, type ReactNode } from 'react';
import { Animated, Pressable, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { useT } from '@/i18n';
import { colors, radius, size, live, themed } from '@/theme/tokens';

import { Txt } from './Txt';

export function IconButton({
  icon: Icon,
  onPress,
  dark,
  badge,
  label,
  diameter = size.iconButton,
  iconColor,
  iconFill,
}: {
  icon: LucideIcon;
  onPress?: PressableProps['onPress'];
  dark?: boolean;
  badge?: boolean;
  /** Accessibility label (already translated). */
  label: string;
  diameter?: number;
  iconColor?: string;
  iconFill?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={Math.max(0, (size.tapMin - diameter) / 2)}
      style={({ pressed }) => ({
        width: diameter,
        height: diameter,
        borderRadius: diameter / 2,
        backgroundColor: dark ? colors.darkRaised : colors.surface,
        alignItems: 'center',
        justifyContent: 'center',
        transform: [{ scale: pressed ? 0.94 : 1 }],
      })}
    >
      <Icon size={22} color={iconColor ?? (dark ? colors.white : colors.ink)} fill={iconFill ?? 'none'} strokeWidth={2} />
      {badge ? (
        <View
          style={{
            position: 'absolute',
            top: 6,
            right: 7,
            width: 10,
            height: 10,
            borderRadius: 5,
            backgroundColor: colors.red,
            borderWidth: 2,
            borderColor: colors.white,
          }}
        />
      ) : null}
    </Pressable>
  );
}

export function Card({
  children,
  style,
  tone = 'white',
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  tone?: 'white' | 'warn' | 'dark';
}) {
  const bg = tone === 'warn' ? colors.warnTint : tone === 'dark' ? colors.dark : colors.surface;
  const border = tone === 'warn' ? '#F2DDB0' : tone === 'dark' ? colors.dark : colors.border;
  return (
    <View
      style={[
        {
          backgroundColor: bg,
          borderRadius: radius.lg,
          borderWidth: 2,
          borderColor: border,
          // the design's cards sit on a 4px "ledge" in the border colour
          borderBottomWidth: 6,
          padding: 18,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export type Status = 'ok' | 'warn' | 'alert' | 'info';

const statusStyle: Record<Status, { bg: string; fg: string }> = live(() => ({
  ok: { bg: colors.okTint, fg: colors.okText },
  warn: { bg: colors.warnTint, fg: colors.warnText },
  alert: { bg: themed('#FBE1E2', '#3A1C20'), fg: themed('#B4262B', '#FF9EA1') },
  info: { bg: colors.infoTint, fg: themed('#1F5F8B', '#8CC8F0') },
}));

export function StatusPill({ status, label, meta }: { status: Status; label: string; meta?: string }) {
  const s = statusStyle[status];
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        alignSelf: 'flex-start',
        backgroundColor: s.bg,
        borderRadius: radius.pill,
        paddingHorizontal: 10,
        paddingVertical: 4,
      }}
    >
      <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: s.fg }} />
      <Txt size={12} weight={600} color={s.fg}>
        {label}
        {meta ? ` · ${meta}` : ''}
      </Txt>
    </View>
  );
}

export function SectionHeader({
  title,
  subtitle,
  onSeeAll,
  link,
}: {
  title: string;
  subtitle?: string;
  onSeeAll?: () => void;
  /** Link text (already translated); defaults to "সব দেখুন". */
  link?: string;
}) {
  const { t } = useT();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Txt size={23} weight={700}>
          {title}
        </Txt>
        {subtitle ? (
          <Txt size={15} color={colors.text2}>
            {subtitle}
          </Txt>
        ) : null}
      </View>
      {onSeeAll ? (
        <Pressable
          onPress={onSeeAll}
          accessibilityRole="link"
          hitSlop={10}
          style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1, borderBottomWidth: 2.5, borderBottomColor: colors.lime, paddingBottom: 1 })}
        >
          <Txt size={15} weight={600} numberOfLines={1}>
            {link ?? t('সব দেখুন')}
          </Txt>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress?: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      style={{
        minHeight: size.tapMin,
        justifyContent: 'center',
        paddingHorizontal: 16,
        borderRadius: radius.pill,
        backgroundColor: active ? colors.ink : colors.surface,
        borderWidth: 2,
        borderColor: active ? colors.ink : colors.border,
      }}
    >
      <Txt size={14} weight={600} color={active ? colors.lime : colors.text}>
        {label}
      </Txt>
    </Pressable>
  );
}

const avatars = {
  'av-1': require('../../assets/avatars/av-1.svg'),
  'av-2': require('../../assets/avatars/av-2.svg'),
  'av-3': require('../../assets/avatars/av-3.svg'),
  'av-4': require('../../assets/avatars/av-4.svg'),
  'av-5': require('../../assets/avatars/av-5.svg'),
  'av-6': require('../../assets/avatars/av-6.svg'),
  'av-7': require('../../assets/avatars/av-7.svg'),
  'av-8': require('../../assets/avatars/av-8.svg'),
  'av-9': require('../../assets/avatars/av-9.svg'),
  'av-t': require('../../assets/avatars/av-t.svg'),
};
export type AvatarId = keyof typeof avatars;
/** A bundled avatar id, or an uploaded photo (path in the `avatars` bucket or a full URL). */
export type AvatarRef = AvatarId | (string & {});

const STORAGE = process.env.EXPO_PUBLIC_SUPABASE_URL;
export function avatarSource(ref: AvatarRef) {
  if (ref in avatars) return avatars[ref as AvatarId];
  if (/^https?:|^file:|^data:/.test(ref)) return { uri: ref };
  return { uri: `${STORAGE}/storage/v1/object/public/avatars/${ref}` };
}

/** True for a stored photo path ("<uid>/<file>"), false for bundled ids. */
export const isPhoto = (ref: string | null | undefined): ref is string => !!ref && !(ref in avatars);

export function Avatar({ id, diameter = 44, ring }: { id: AvatarRef; diameter?: number; ring?: string }) {
  return (
    <View
      style={{
        width: diameter,
        height: diameter,
        borderRadius: diameter / 2,
        borderWidth: ring ? 3 : 0,
        borderColor: ring,
        overflow: 'hidden',
        backgroundColor: colors.paper,
      }}
    >
      <Image source={avatarSource(id)} style={{ width: '100%', height: '100%' }} contentFit="cover" transition={150} cachePolicy="memory-disk" />
    </View>
  );
}

export function AvatarStack({ ids, diameter = 40, ring = colors.white }: { ids: AvatarRef[]; diameter?: number; ring?: string }) {
  return (
    <View style={{ flexDirection: 'row' }}>
      {ids.map((id, i) => (
        <View key={id} style={{ marginLeft: i === 0 ? 0 : -diameter * 0.3 }}>
          <Avatar id={id} diameter={diameter} ring={ring} />
        </View>
      ))}
    </View>
  );
}

/**
 * Chunky 3D button from the design: a solid face on a darker base
 * (box-shadow 0 6px 0). Pressing sinks the face 4px, like the design's
 * style-active rule.
 */
export const BUTTON_TONES = live(() => ({
  teal: { face: colors.teal, base: colors.deepGreen, text: colors.limeBright },
  ink: { face: colors.ink, base: '#000000', text: colors.white },
  lime: { face: colors.lime, base: colors.limeDark, text: colors.ink },
  white: { face: colors.surface, base: colors.borderStrong, text: colors.text },
  red: { face: colors.red, base: '#A92F33', text: colors.white },
} as const));

/**
 * A surface standing on a darker "ledge" (the design's `box-shadow: 0 Npx 0`).
 * On press the face springs down onto its base; native driver, so it stays at 60fps.
 */
export function Raised({
  face,
  base,
  depth = 5,
  radius: r = 24,
  onPress,
  disabled,
  label,
  role = 'button',
  style,
  faceStyle,
  children,
}: {
  face: string;
  base: string;
  depth?: number;
  radius?: number;
  onPress?: () => void;
  disabled?: boolean;
  /** Accessibility label (already translated). */
  label?: string;
  role?: 'button' | 'link' | 'none';
  style?: StyleProp<ViewStyle>;
  faceStyle?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const [press] = useState(() => new Animated.Value(0));
  const to = (v: number) =>
    Animated.spring(press, { toValue: v, useNativeDriver: true, speed: 40, bounciness: v ? 0 : 8 }).start();
  return (
    <Pressable
      onPress={onPress}
      onPressIn={onPress ? () => to(1) : undefined}
      onPressOut={onPress ? () => to(0) : undefined}
      disabled={disabled}
      accessibilityRole={onPress ? role : undefined}
      accessibilityLabel={label}
      accessibilityState={disabled ? { disabled } : undefined}
      style={[{ paddingBottom: depth, opacity: disabled ? 0.55 : 1 }, style]}
    >
      <View style={{ position: 'absolute', left: 0, right: 0, top: depth, bottom: 0, borderRadius: r, backgroundColor: base }} />
      <Animated.View
        style={[
          { borderRadius: r, backgroundColor: face },
          faceStyle,
          { transform: [{ translateY: press.interpolate({ inputRange: [0, 1], outputRange: [0, Math.max(0, depth - 2)] }) }] },
        ]}
      >
        {children}
      </Animated.View>
    </Pressable>
  );
}

export function Button3D({
  label,
  onPress,
  tone = 'teal',
  icon: Icon,
  height = 62,
  depth = 6,
  radius: r = 20,
  disabled,
  busy,
  style,
  fontSize = 20,
}: {
  label: string;
  onPress?: () => void;
  tone?: keyof typeof BUTTON_TONES;
  icon?: ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  height?: number;
  depth?: number;
  radius?: number;
  disabled?: boolean;
  busy?: ReactNode;
  style?: StyleProp<ViewStyle>;
  fontSize?: number;
}) {
  const c = BUTTON_TONES[tone];
  return (
    <Raised
      face={c.face}
      base={c.base}
      depth={depth}
      radius={r}
      onPress={onPress}
      disabled={disabled}
      label={label}
      style={style}
      faceStyle={{ height, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 16 }}
    >
      {busy ?? (
        <>
          {Icon ? <Icon size={22} color={c.text} strokeWidth={2.3} /> : null}
          <Txt size={fontSize} weight={700} color={c.text} numberOfLines={1} style={{ flexShrink: 1 }}>
            {label}
          </Txt>
        </>
      )}
    </Raised>
  );
}

/**
 * An outlined box standing on a ledge, drawn as two nested views (outline colour outside, face
 * inside) instead of uneven border widths. Content is clipped to the inner face, so it can never
 * cover or cut the outline at the rounded corners (iOS clips to the outer edge otherwise).
 */
export function Framed({
  children,
  radius: r = 24,
  outline = colors.outline,
  line = 2,
  depth = 5,
  face = colors.surface,
  style,
  faceStyle,
}: {
  children: ReactNode;
  radius?: number;
  outline?: string;
  line?: number;
  depth?: number;
  face?: string;
  style?: StyleProp<ViewStyle>;
  faceStyle?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ backgroundColor: outline, borderRadius: r, padding: line, paddingBottom: line + depth }, style]}>
      <View style={[{ backgroundColor: face, borderRadius: r - line, overflow: 'hidden' }, faceStyle]}>{children}</View>
    </View>
  );
}
