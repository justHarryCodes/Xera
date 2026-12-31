import { NativeTabs } from 'expo-router/native-tabs';
import { useAuth } from '@/lib/auth';
import { color } from '@/theme';

const badge = (n: number | undefined) => (!n ? null : n > 99 ? '99+' : String(n));

/**
 * Five tabs, most-used first (laws 2, 11, 20): Home, Discover, Jobs, Messages, Profile.
 * Jobs is open to visitors; Bookings opens from Profile.
 * Alerts live behind the bell on Home, where people expect them (law 1).
 */
export default function TabsLayout() {
  const { me } = useAuth();
  const messages = badge(me?.counts.messages);
  return (
    <NativeTabs backgroundColor={color.bg} tintColor={color.brand} labelStyle={{ selected: { color: color.brand } }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} md="home" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="discover">
        <NativeTabs.Trigger.Label>Discover</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="magnifyingglass" md="search" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="jobs">
        <NativeTabs.Trigger.Label>Jobs</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'briefcase', selected: 'briefcase.fill' }} md="work" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="messages">
        <NativeTabs.Trigger.Label>Messages</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'message', selected: 'message.fill' }} md="chat" />
        {messages && <NativeTabs.Trigger.Badge>{messages}</NativeTabs.Trigger.Badge>}
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="profile">
        <NativeTabs.Trigger.Label>Profile</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'person.crop.circle', selected: 'person.crop.circle.fill' }} md="person" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
