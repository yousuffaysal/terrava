/**
 * Sentry crash and error reporting (project foxmen-studio/terrava-mobile).
 *
 * Privacy: TERRAVA handles location and SOS data, so sendDefaultPii stays off
 * (no IP addresses or concrete route params), Session Replay keeps the SDK's
 * default masking of all text and images, and the user is identified by their
 * Supabase id only, never by email or phone.
 *
 * Sampling: everything in development so a test shows up immediately; 10% of
 * traces and sessions in production, plus every session that hits an error.
 */
import * as Sentry from '@sentry/react-native';
import { isRunningInExpoGo } from 'expo';

const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
const dev = __DEV__;

export const sentryEnabled = !!dsn;

if (dsn) {
  Sentry.init({
    dsn,
    environment: dev ? 'development' : 'production',
    sendDefaultPii: false,
    tracesSampleRate: dev ? 1.0 : 0.1,
    profilesSampleRate: 1.0, // of sampled traces
    enableLogs: true,
    replaysSessionSampleRate: dev ? 1.0 : 0.1,
    replaysOnErrorSampleRate: 1.0,
    enableNativeFramesTracking: !isRunningInExpoGo(),
    integrations: [
      Sentry.expoRouterIntegration({ enableTimeToInitialDisplay: !isRunningInExpoGo() }),
      Sentry.mobileReplayIntegration(),
    ],
  });
}

/** Tag events with the signed-in user's id (no email or phone). */
export function setSentryUser(userId: string | null) {
  if (!dsn) return;
  Sentry.setUser(userId ? { id: userId } : null);
}

export { Sentry };
