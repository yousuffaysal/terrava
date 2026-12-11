import { View } from 'react-native';

import { useT } from '@/i18n';
import { colors, radius } from '@/theme/tokens';

import { Pad, TabScreen } from './Screen';
import { Txt } from './Txt';

/** Temporary screen for routes whose design (Sxx) isn't built yet. */
export function Placeholder({ title, screenId, note }: { title: string; screenId: string; note: string }) {
  const { t } = useT();
  return (
    <TabScreen>
      <Pad gap={12}>
        <Txt font="label" size={12} weight={700} upper color={colors.text3}>
          {screenId}
        </Txt>
        <Txt size={32} weight={800}>
          {t(title)}
        </Txt>
        <View style={{ backgroundColor: colors.limeTint, borderRadius: radius.md, padding: 16 }}>
          <Txt size={14} color={colors.text2}>
            {note}
          </Txt>
        </View>
      </Pad>
    </TabScreen>
  );
}
