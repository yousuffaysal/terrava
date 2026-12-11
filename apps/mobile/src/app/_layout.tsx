import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';

import { GroupSosWatcher } from '@/components/GroupSosWatcher';
import { useLangStore } from '@/i18n';
import { Sentry } from '@/lib/sentry';
import { useAuthListener } from '@/services/auth';
import { usePrefsSync } from '@/services/trips';
import { usePrefs } from '@/store/prefs';
import { fontAssets } from '@/theme/fonts';
import { colors } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync().catch(() => {});

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1 } } });

function RootLayout() {
  useAuthListener();
  usePrefsSync();
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  const [langReady, setLangReady] = useState(useLangStore.persist.hasHydrated());
  const [prefsReady, setPrefsReady] = useState(usePrefs.persist.hasHydrated());

  useEffect(() => {
    if (langReady) return;
    return useLangStore.persist.onFinishHydration(() => setLangReady(true));
  }, [langReady]);

  useEffect(() => {
    if (prefsReady) return;
    return usePrefs.persist.onFinishHydration(() => setPrefsReady(true));
  }, [prefsReady]);

  const ready = (fontsLoaded || !!fontError) && langReady && prefsReady;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (!ready) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.paper } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="sos" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
        <Stack.Screen name="assistant" options={{ presentation: 'modal' }} />
        <Stack.Screen name="destination/[slug]" />
        <Stack.Screen name="sign-in" options={{ presentation: 'modal' }} />
        <Stack.Screen name="auth-callback" />
        <Stack.Screen name="welcome" options={{ animation: 'fade' }} />
        <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
        <Stack.Screen name="preferences" />
        <Stack.Screen name="plan/new" />
        <Stack.Screen name="trip/[id]" />
        <Stack.Screen name="community" />
        <Stack.Screen name="group/new" />
        <Stack.Screen name="group/[id]/index" />
        <Stack.Screen name="group/[id]/map" />
        <Stack.Screen name="group/[id]/chat" />
        <Stack.Screen name="group/[id]/tools" />
        <Stack.Screen name="group/sos/[id]" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
        <Stack.Screen name="j/[code]" />
      </Stack>
      <GroupSosWatcher />
    </QueryClientProvider>
  );
}

export default Sentry.wrap(RootLayout);
