/**
 * Building blocks shared by the group-trip screens (S15–S20): the centred page
 * header, white field cards, the date strip and the destination sheet.
 */
import { router } from 'expo-router';
import { useState, type ComponentType, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackIcon, CheckIcon, CloseIcon, SearchIcon } from '@/components/icons';
import { Txt } from '@/components/Txt';
import { useT } from '@/i18n';
import { addDays, toIsoDate } from '@/services/starterPlan';
import type { Destination } from '@/services/destinations';
import { shortDate } from '@/utils/dates';
import { uiFont } from '@/theme/fonts';
import { colors, themed } from '@/theme/tokens';

export { clock, distLabel } from '@/utils/dates';

type IconT = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

export function RoundButton({ icon: I, onPress, label, dark, tone }: { icon: IconT; onPress?: () => void; label: string; dark?: boolean; tone?: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: tone ?? (dark ? colors.ink : colors.white),
        borderWidth: dark || tone ? 0 : 2,
        borderColor: colors.border,
        alignItems: 'center',
        justifyContent: 'center',
        transform: [{ scale: pressed ? 0.92 : 1 }],
      })}
    >
      <I size={22} color={dark ? colors.lime : colors.text} strokeWidth={2.2} />
    </Pressable>
  );
}

/** Back button, centred title, optional right action: the header every pushed screen in the design uses. */
export function PageHeader({ title, right, onBack, dark }: { title: string; right?: ReactNode; onBack?: () => void; dark?: boolean }) {
  const { t } = useT();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 20, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <RoundButton icon={BackIcon} label={t('ফিরে যান')} onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/trips')))} />
      <Txt size={19} weight={700} numberOfLines={1} color={dark ? colors.white : colors.text} style={{ flex: 1, textAlign: 'center' }}>
        {title}
      </Txt>
      <View style={{ width: 48, alignItems: 'flex-end' }}>{right}</View>
    </View>
  );
}

export function FieldCard({
  icon: I,
  label,
  children,
  onPress,
  trailing,
  style,
}: {
  icon?: IconT;
  label: string;
  children: ReactNode;
  onPress?: () => void;
  trailing?: ReactNode;
  style?: object;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => [
        {
          backgroundColor: colors.surface,
          borderWidth: 2,
          borderBottomWidth: 5,
          borderColor: colors.border,
          borderRadius: 24,
          paddingVertical: 12,
          paddingHorizontal: 16,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 14,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
        style,
      ]}
    >
      {I ? (
        <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' }}>
          <I size={21} color={colors.text} strokeWidth={2.1} />
        </View>
      ) : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt size={14.5} color={colors.text2}>
          {label}
        </Txt>
        {children}
      </View>
      {trailing}
    </Pressable>
  );
}

/** Horizontal strip of the next `days` dates, starting from `from`. */
export function DateStrip({ value, onChange, from, days = 120 }: { value: string; onChange: (iso: string) => void; from?: string; days?: number }) {
  const { lang } = useT();
  const start = from ?? toIsoDate(new Date());
  const list = Array.from({ length: days }, (_, k) => addDays(start, k));
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 2 }}>
      {list.map((d) => {
        const on = d === value;
        return (
          <Pressable
            key={d}
            onPress={() => onChange(d)}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            style={{ height: 44, paddingHorizontal: 14, borderRadius: 22, justifyContent: 'center', backgroundColor: on ? colors.ink : colors.surface, borderWidth: 2, borderColor: on ? colors.ink : colors.border }}
          >
            <Txt size={15} weight={700} color={on ? colors.lime : colors.text}>
              {shortDate(d, lang)}
            </Txt>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** Full-height sheet with search for picking one destination. */
export function DestinationSheet({ visible, items, value, onPick, onClose }: { visible: boolean; items: Destination[]; value?: string; onPick: (slug: string) => void; onClose: () => void }) {
  const { t, lang } = useT();
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState('');
  const query = q.trim().toLowerCase();
  const shown = items.filter((d) => !query || [d.name.bn, d.name.en, d.region?.bn, d.region?.en].some((x) => x?.toLowerCase().includes(query)));
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.paper, paddingTop: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, gap: 12 }}>
          <Txt size={22} weight={700} style={{ flex: 1 }}>
            {t('গন্তব্য বেছে নিন')}
          </Txt>
          <RoundButton icon={CloseIcon} label={t('বন্ধ করুন')} onPress={onClose} />
        </View>
        <View style={{ margin: 20, marginBottom: 10, height: 54, borderRadius: 20, borderWidth: 2, borderColor: colors.outline, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 10 }}>
          <SearchIcon size={20} color={colors.text3} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder={t('জায়গার নাম লিখুন')}
            placeholderTextColor={colors.text5}
            style={{ flex: 1, fontSize: 17, fontFamily: uiFont(lang, 500), color: colors.text }}
          />
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 24, gap: 8 }} keyboardShouldPersistTaps="handled">
          {shown.map((d) => {
            const on = d.slug === value;
            return (
              <Pressable
                key={d.slug}
                onPress={() => onPick(d.slug)}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  padding: 14,
                  borderRadius: 20,
                  borderWidth: 2,
                  borderColor: on ? colors.limeDark : colors.border,
                  backgroundColor: on ? themed('#EEF7C9', '#2A3A1C') : colors.surface,
                  transform: [{ scale: pressed ? 0.98 : 1 }],
                })}
              >
                <View style={{ flex: 1 }}>
                  <Txt color={(on ? colors.ink : colors.text)} size={17} weight={700}>
                    {d.name[lang]}
                  </Txt>
                  {d.region ? (
                    <Txt size={14} color={colors.text3}>
                      {d.region[lang]}
                    </Txt>
                  ) : null}
                </View>
                {on ? <CheckIcon size={22} color={(on ? colors.ink : colors.text)} strokeWidth={2.6} /> : null}
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    </Modal>
  );
}

/** Small tinted circle holding an icon (used by announcements, tools). */
export function IconDot({ icon: I, bg, color = colors.ink, size = 42 }: { icon: IconT; bg: string; color?: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <I size={Math.round(size * 0.5)} color={color} strokeWidth={2.1} />
    </View>
  );
}

