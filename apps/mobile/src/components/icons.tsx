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

/** Circle as path data, so `make()` can draw it. */
const circle = (cx: number, cy: number, r: number) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;

// Home (S04) icons, path data copied from the design.
export const PinIcon = make(['M12 21s-7-6.2-7-11.5A7 7 0 0112 2.5a7 7 0 017 7C19 14.8 12 21 12 21z', circle(12, 9.5, 2.5)]);
export const ChevronDownIcon = make(['M6 9l6 6 6-6']);
export const ChevronRightIcon = make(['M9 6l6 6-6 6']);
export const ArrowRightIcon = make(['M5 12h14M13 6l6 6-6 6']);
export const BellIcon = make(['M6 16v-5a6 6 0 0112 0v5l1.5 2h-15z', 'M10 20.5a2 2 0 004 0']);
export const SearchIcon = make([circle(11, 11, 7), 'M20 20l-3.5-3.5']);
export const MicIcon = make(['M12 3a3 3 0 013 3v5a3 3 0 01-6 0V6a3 3 0 013-3z', 'M5 11a7 7 0 0014 0M12 18v3']);
export const IslandIcon = make(['M12 21v-9M12 12c-1-3-4-5-8-4M12 12c1-3 4-5 8-4M12 12c-3-1-6 0-7 3M12 12c3-1 6 0 7 3M3 21h18']);
export const RouteIcon = make([circle(6, 19, 2), circle(18, 5, 2), 'M8 19h8.5a3.5 3.5 0 000-7h-9a3.5 3.5 0 010-7H16']);
export const NearIcon = make(['M20 4L3 11l7 3 3 7z']);
export const ShieldCheckIcon = make(['M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z', 'M8.5 12l2.5 2.5 4.5-4.5']);
export const SirenIcon = make(['M6 18v-6a6 6 0 0112 0v6', 'M4 18h16v3H4zM12 2v2M4.5 5L6 6.5M19.5 5L18 6.5M10 12a2 2 0 012-2']);
export const PlusIcon = make(['M12 5v14M5 12h14']);
export const FogIcon = make(['M7 12a4 4 0 01-.5-8 5.5 5.5 0 0110.6 1.5A3.5 3.5 0 0117 12', 'M4 16h16M6 20h12']);
export const DropIcon = make(['M12 3s6 6.5 6 11a6 6 0 01-12 0c0-4.5 6-11 6-11z']);
export const CheckCircleIcon = make([circle(12, 12, 9), 'M8 12.5l2.5 2.5L16 9.5']);
export const ThumbIcon = make(['M7 11v9H4v-9zM7 11l4-8a2.5 2.5 0 012.5 2.5V9h5a2 2 0 012 2.3l-1.2 7A2 2 0 0117.3 20H7']);
export const HeartIcon = make(['M12 20s-7.5-4.5-7.5-10A4.5 4.5 0 0112 7a4.5 4.5 0 017.5 3c0 5.5-7.5 10-7.5 10z']);
export const HeartFilledIcon = make(['M12 20s-7.5-4.5-7.5-10A4.5 4.5 0 0112 7a4.5 4.5 0 017.5 3c0 5.5-7.5 10-7.5 10z'], true);
export const BookmarkIcon = make(['M6 3h12v18l-6-4-6 4z']);
export const BookmarkFilledIcon = make(['M6 3h12v18l-6-4-6 4z'], true);
export const FilterIcon = make(['M4 6h16M7 12h10M10 18h4']);
export const CloseIcon = make(['M6 6l12 12M18 6L6 18']);
export const SendIcon = make(['M21 3L10 14M21 3l-7 18-4-7-7-4z']);
export const CameraIcon = make(['M4 8h3l2-3h6l2 3h3a1 1 0 011 1v10a1 1 0 01-1 1H4a1 1 0 01-1-1V9a1 1 0 011-1z', circle(12, 13.5, 3.5)]);
export const ClockIcon = make([circle(12, 12, 9), 'M12 7v5l3 2']);
export const ImageIcon = make(['M5 4h14a2 2 0 012 2v12a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2z', 'M3 16l5-5 4 4 3-3 6 6', circle(15.5, 8.5, 1.5)]);
