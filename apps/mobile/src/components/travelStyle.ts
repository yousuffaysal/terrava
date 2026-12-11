/** Icons for the profile travel styles (premium line icons, never emoji). */
import { Backpack, BedDouble, Camera, Compass, UsersRound, UtensilsCrossed, type LucideIcon } from 'lucide-react-native';

import type { TravelStyle } from '@/services/profile';

export const TRAVEL_STYLE_ICON: Record<TravelStyle, LucideIcon> = {
  backpacker: Backpack,
  explorer: Compass,
  comfort: BedDouble,
  family: UsersRound,
  photographer: Camera,
  foodie: UtensilsCrossed,
};
