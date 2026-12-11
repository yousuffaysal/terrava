/**
 * Small shared building blocks listed in Handoff §7:
 * IconButton, Card, StatusPill, SectionHeader, Chip, Avatar, AvatarStack.
 */
import { Image } from 'expo-image';
import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { useT } from '@/i18n';
import { colors, radius, size } from '@/theme/tokens';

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
        backgroundColor: dark ? colors.darkRaised : colors.white,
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
  const bg = tone === 'warn' ? colors.warnTint : tone === 'dark' ? colors.dark : colors.white;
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

const statusStyle: Record<Status, { bg: string; fg: string }> = {
  ok: { bg: colors.okTint, fg: colors.okText },
  warn: { bg: colors.warnTint, fg: colors.warnText },
  alert: { bg: '#FBE1E2', fg: '#B4262B' },
  info: { bg: colors.infoTint, fg: '#1F5F8B' },
};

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
}: {
  title: string;
  subtitle?: string;
  onSeeAll?: () => void;
}) {
  const { t } = useT();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
      <View style={{ flex: 1 }}>
        <Txt size={22} weight={700}>
          {title}
        </Txt>
        {subtitle ? (
          <Txt size={14} color={colors.text3}>
            {subtitle}
          </Txt>
        ) : null}
      </View>
      {onSeeAll ? (
        <Pressable onPress={onSeeAll} accessibilityRole="link" hitSlop={10}>
          <Txt
            size={14}
            weight={600}
            style={{ borderBottomWidth: 3, borderBottomColor: colors.lime, paddingBottom: 1 }}
          >
            {t('সব দেখুন')}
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
        backgroundColor: active ? colors.ink : colors.white,
        borderWidth: 2,
        borderColor: active ? colors.ink : colors.border,
      }}
    >
      <Txt size={14} weight={600} color={active ? colors.lime : colors.ink}>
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
  'av-t': require('../../assets/avatars/av-t.svg'),
};
export type AvatarId = keyof typeof avatars;

export function Avatar({ id, diameter = 44, ring }: { id: AvatarId; diameter?: number; ring?: string }) {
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
      <Image source={avatars[id]} style={{ width: '100%', height: '100%' }} contentFit="cover" />
    </View>
  );
}

export function AvatarStack({ ids, diameter = 40, ring = colors.white }: { ids: AvatarId[]; diameter?: number; ring?: string }) {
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
