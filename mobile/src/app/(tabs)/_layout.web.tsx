import { Tabs } from 'expo-router';
import { Icon, type IconName } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { color, font } from '@/theme';

/**
 * Web build only: the same five tabs, as a bottom bar like on phones
 * (native tabs draw at the top on web). Phones use _layout.tsx.
 */
function TabIcon({ on, off, focused, tint }: { on: IconName; off: IconName; focused: boolean; tint: unknown }) {
  return <Icon name={focused ? on : off} size={22} tint={typeof tint === 'string' ? tint : color.muted} />;
}
const icon = (on: IconName, off: IconName) => function TabBarIcon({ color: c, focused }: { color: unknown; focused: boolean }) {
  return <TabIcon on={on} off={off} focused={focused} tint={c} />;
};

export default function TabsLayout() {
  const { me } = useAuth();
  const messages = me?.counts.messages || undefined;
  return (
    <Tabs screenOptions={{
      headerShown: false,
      tabBarActiveTintColor: color.brand,
      tabBarInactiveTintColor: color.muted,
      tabBarLabelStyle: { fontSize: font.caption, fontWeight: '700' },
      tabBarStyle: { backgroundColor: color.white, borderTopColor: color.line, height: 64, paddingTop: 6, paddingBottom: 8 },
    }}>
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: icon('home', 'home-outline') }} />
      <Tabs.Screen name="discover" options={{ title: 'Discover', tabBarIcon: icon('search', 'search-outline') }} />
      <Tabs.Screen name="jobs" options={{ title: 'Jobs', tabBarIcon: icon('briefcase', 'briefcase-outline') }} />
      <Tabs.Screen name="messages" options={{ title: 'Messages', tabBarIcon: icon('chatbubbles', 'chatbubbles-outline'), tabBarBadge: messages, tabBarBadgeStyle: { backgroundColor: color.brand } }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: icon('person', 'person-outline') }} />
    </Tabs>
  );
}
