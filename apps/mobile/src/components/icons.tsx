/**
 * Icons the design draws itself (not in lucide). Same props as lucide icons
 * so they can be passed wherever a LucideIcon is expected.
 */
import Svg, { Path } from 'react-native-svg';

type IconProps = { size?: number; color?: string; strokeWidth?: number };

/** Road with centre dashes (design "/|\" road icon). */
export function RoadIcon({ size = 24, color = 'currentColor', strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M5 21 9 3M19 21 15 3M12 5v2M12 11v2M12 17v2" />
    </Svg>
  );
}

function make(d: string[], fill = false) {
  return function DesignIcon({ size = 24, color = '#141518', strokeWidth = 2 }: IconProps) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill={fill ? color : 'none'} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
        {d.map((p, i) => (
          <Path key={i} d={p} />
        ))}
      </Svg>
    );
  };
}

// Interest / category icons, path data copied from the design (S03, S04).
export const HillsIcon = make(['M3 20l6.5-11 4 6.5 2.5-4L21 20z', 'M8 11.5l1.5 1 1.5-1']);
export const SeaIcon = make(['M2 15c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M2 20c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2']);
export const NatureIcon = make(['M5 19c0-8 5-14 15-14 0 10-6 15-14 15', 'M5 19l8-8']);
export const HistoryIcon = make(['M3 9l9-5 9 5M5 9v9M9.5 9v9M14.5 9v9M19 9v9M3 21h18']);
export const TeaIcon = make(['M12 21v-8', 'M12 13c-4 0-7-3-7-7 4 0 7 3 7 7zM12 13c0-4 3-7 7-7 0 4-3 7-7 7z']);
export const FoodIcon = make(['M3 11h18a9 9 0 01-18 0zM8 7c0-1 1-1.5 1-2.5M12 7c0-1 1-1.5 1-2.5M16 7c0-1 1-1.5 1-2.5']);
export const CheckIcon = make(['M5 12.5l4.5 4.5L19 7.5']);
export const BackIcon = make(['M15 5l-7 7 7 7']);

export const INTEREST_ICONS = { hills: HillsIcon, sea: SeaIcon, nature: NatureIcon, history: HistoryIcon, tea: TeaIcon, food: FoodIcon } as const;
/** Unselected tile tint per interest (S03). */
export const INTEREST_TINTS = { hills: '#EAF5C3', sea: '#DCEEFA', nature: '#DDF2E3', history: '#F6E7CF', tea: '#EAF5C3', food: '#FDE9D9' } as const;

// Bottom navigation icons (S04 dock).
export const NavHomeIcon = make(['M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6h-6v6H4a1 1 0 01-1-1z']);
export const NavExploreIcon = make(['M12 3a9 9 0 110 18 9 9 0 010-18z', 'M15.5 8.5l-2 5-5 2 2-5z']);
export const NavTripIcon = make(['M6 7h12a3 3 0 013 3v7a3 3 0 01-3 3H6a3 3 0 01-3-3v-7a3 3 0 013-3z', 'M9 7V5a2 2 0 012-2h2a2 2 0 012 2v2M3 13h18']);
export const NavSafetyIcon = make(['M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z']);
export const NavProfileIcon = make(['M12 4a4 4 0 110 8 4 4 0 010-8z', 'M4 21a8 8 0 0116 0']);
