import 'expo-sqlite/localStorage/install';

import { createClient } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

/** False when apps/mobile/.env is missing: the app then runs on bundled demo data. */
export const supabaseConfigured = Boolean(url && key && !url.includes('YOUR-PROJECT-REF'));

// Only the public URL + anon/publishable key ever ship in the app. Row Level
// Security (supabase/migrations) is what protects data. Never add a secret key here.
export const supabase = createClient(supabaseConfigured ? url! : 'https://placeholder.supabase.co', key ?? 'missing', {
  auth: {
    storage: localStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    // Email links come back as terrava://auth-callback?code=… and are exchanged on-device.
    flowType: 'pkce',
  },
});
