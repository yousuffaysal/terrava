/** S01 Splash as a route (replay / first launch); the same animation also plays on every app start. */
import { router } from 'expo-router';
import { useCallback } from 'react';

import { SplashIntro } from '@/components/SplashIntro';

export default function Welcome() {
  const done = useCallback(() => router.replace('/onboarding'), []);
  return <SplashIntro onDone={done} />;
}
