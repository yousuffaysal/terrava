import { Tabs } from 'expo-router/js-tabs';

import { BottomNav } from '@/components/BottomNav';

export default function TabsLayout() {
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
