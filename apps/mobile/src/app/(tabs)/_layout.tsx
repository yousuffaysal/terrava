import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';

import { BottomNav } from '@/components/BottomNav';
import { usePrefs } from '@/store/prefs';

export default function TabsLayout() {
  // First launch: S01 splash (root overlay) → S02 onboarding → S03 preferences (Handoff workflow 1).
  const onboarded = usePrefs((s) => s.onboarded);
  if (!onboarded) return <Redirect href="/onboarding" />;

  return (
    <Tabs tabBar={(props) => <BottomNav {...props} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="explore" />
      <Tabs.Screen name="trips" />
      <Tabs.Screen name="safety" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}
