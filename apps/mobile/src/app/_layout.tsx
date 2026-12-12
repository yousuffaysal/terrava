import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { Animated, StyleSheet } from 'react-native';

import { GroupSosWatcher } from '@/components/GroupSosWatcher';
import { NewsAlertPopup } from '@/components/news';
import { queryClient } from '@/lib/queryClient';
import { SplashIntro } from '@/components/SplashIntro';
import { ThemeCurtain } from '@/components/ThemeCurtain';
import { useIntroDone } from '@/store/news';
import { useLangStore } from '@/i18n';
import { Sentry } from '@/lib/sentry';
import { useAuthListener } from '@/services/auth';
import { usePrefsSync } from '@/services/trips';
import { usePrefs } from '@/store/prefs';
import { useTheme } from '@/store/theme';
import { fontAssets } from '@/theme/fonts';
import { applyScheme, colors } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync().catch(() => {});


function RootLayout() {
  useAuthListener();
  usePrefsSync();
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  const [langReady, setLangReady] = useState(useLangStore.persist.hasHydrated());
  const [prefsReady, setPrefsReady] = useState(usePrefs.persist.hasHydrated());
  const [themeReady, setThemeReady] = useState(useTheme.persist.hasHydrated());

  useEffect(() => {
    if (langReady) return;
    return useLangStore.persist.onFinishHydration(() => setLangReady(true));
  }, [langReady]);

  useEffect(() => {
    if (prefsReady) return;
    return usePrefs.persist.onFinishHydration(() => setPrefsReady(true));
  }, [prefsReady]);

  useEffect(() => {
    if (themeReady) return;
    return useTheme.persist.onFinishHydration(() => setThemeReady(true));
  }, [themeReady]);

  const ready = (fontsLoaded || !!fontError) && langReady && prefsReady && themeReady;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (!ready) return null;
  return <App />;
}

/** The S01 splash plays over the app on every start, then fades away. */
function IntroOverlay() {
  const [show, setShow] = useState(true);
  const [fade] = useState(() => new Animated.Value(1));
  const done = useCallback(() => {
    Animated.timing(fade, { toValue: 0, duration: 350, useNativeDriver: true }).start(() => {
      setShow(false);
      useIntroDone.getState().setDone();
    });
  }, [fade]);
  if (!show) return null;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade, zIndex: 100 }]}>
      <StatusBar style="light" />
      <SplashIntro onDone={done} />
    </Animated.View>
  );
}

function App() {
  const scheme = useTheme((s) => s.scheme);
  // Point the palette at the chosen scheme before anything below reads it. The navigator is keyed
  // by scheme, so a switch rebuilds every screen with the new colours (ThemeCurtain covers it).
  applyScheme(scheme);
  return (
    <QueryClientProvider client={queryClient}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack key={scheme} screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.paper } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="sos" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
        <Stack.Screen name="assistant" options={{ presentation: 'modal' }} />
        <Stack.Screen name="destination/[slug]" />
        <Stack.Screen name="sign-in" options={{ presentation: 'modal' }} />
        <Stack.Screen name="auth-callback" />
        <Stack.Screen name="welcome" options={{ animation: 'fade' }} />
        <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
        <Stack.Screen name="preferences" />
        <Stack.Screen name="profile-edit" />
        <Stack.Screen name="share-card" />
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
        <Stack.Screen name="news" />
      </Stack>
      <GroupSosWatcher />
      <ThemeCurtain />
      <NewsAlertPopup />
      <IntroOverlay />
    </QueryClientProvider>
  );
}

export default Sentry.wrap(RootLayout);
