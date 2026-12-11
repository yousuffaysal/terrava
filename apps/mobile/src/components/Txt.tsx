import { Text, type TextProps, type TextStyle } from 'react-native';

import { useLangStore } from '@/i18n';
import { colors } from '@/theme/tokens';
import { displayFont, labelFont, uiFont, type Weight } from '@/theme/fonts';

type Props = TextProps & {
  /** ui = Anek Bangla / Inter, label = Sora, display = Melons */
  font?: 'ui' | 'label' | 'display';
  weight?: Weight;
  size?: number;
  color?: string;
  align?: TextStyle['textAlign'];
  upper?: boolean;
};

export function Txt({
  font = 'ui',
  weight = 400,
  size = 15,
  color = colors.ink,
  align,
  upper,
  style,
  ...rest
}: Props) {
  const lang = useLangStore((s) => s.lang);
  const fontFamily = font === 'display' ? displayFont : font === 'label' ? labelFont(weight) : uiFont(lang, weight);
  // Bangla glyphs have tall ascenders/descenders: give them more line height.
  const lineHeight = Math.round(size * (lang === 'bn' && font === 'ui' ? 1.4 : 1.25));
  return (
    <Text
      {...rest}
      style={[
        {
          fontFamily,
          fontSize: size,
          lineHeight,
          color,
          textAlign: align,
          textTransform: upper ? 'uppercase' : undefined,
          letterSpacing: font === 'label' && upper ? 0.8 : undefined,
        },
        style,
      ]}
    />
  );
}
