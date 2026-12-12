/** The TERRAVA assistant robot, path data copied from the design (S04 dock). */
import Svg, { Circle, Ellipse, Line, Path, Rect } from 'react-native-svg';

import { colors } from '@/theme/tokens';

export function Robot({ size = 34 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40" fill="none">
      <Line x1="20" y1="4.5" x2="20" y2="10" stroke={colors.text} strokeWidth={2.5} strokeLinecap="round" />
      <Circle cx="20" cy="4" r="3" fill={colors.teal} />
      <Rect x="6" y="10" width="28" height="22" rx="9" fill={colors.ink} />
      <Rect x="2.5" y="17" width="4" height="8" rx="2" fill={colors.ink} />
      <Rect x="33.5" y="17" width="4" height="8" rx="2" fill={colors.ink} />
      <Ellipse cx="14.5" cy="20" rx="3" ry="3.6" fill={colors.limeBright} />
      <Ellipse cx="25.5" cy="20" rx="3" ry="3.6" fill={colors.limeBright} />
      <Path d="M15.5 26.5Q20 29.5 24.5 26.5" stroke={colors.limeBright} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}
