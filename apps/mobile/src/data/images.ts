/**
 * Bundled destination photos, keyed by destination slug. These come from the
 * design file. Production photos will live in Supabase Storage
 * (destination_media.storage_path) with source + licence recorded.
 */
import type { ImageSource } from 'expo-image';

export const destinationImages: Record<string, ImageSource> = {
  nilgiri: require('../../assets/slots/home-rec-1.webp'),
  'sajek-valley': require('../../assets/slots/s1-hero.webp'),
  lawachara: require('../../assets/slots/home-rec-3.webp'),
  sreemangal: require('../../assets/hero/sylhet.webp'),
  kuakata: require('../../assets/slots/home-m-2.webp'),
  'tanguar-haor': require('../../assets/slots/home-m-3.webp'),
  'saint-martin': require('../../assets/hero/saint-martin.webp'),
  sundarbans: require('../../assets/hero/sundarbans.webp'),
  damtua: require('../../assets/slots/home-gem-1.webp'),
  rajkandi: require('../../assets/hero/waterfall.webp'),
  'panam-nagar': require('../../assets/hero/panam.webp'),
};
