import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { View } from 'react-native';
import type { ProfileSummary } from '@xera/api';
import { kindOf, ProfileHero, ProfileShortcuts, type ProfileKind } from '@/components/profile-hero';
import { ListGroup, ListRow, Screen, SignInPrompt, T } from '@/components/ui';
import { api, API_URL } from '@/lib/api';
import { useArea } from '@/lib/area';
import { useAuth } from '@/lib/auth';
import { space } from '@/theme';



/** Who you are (in your role's colours), your numbers, your role's shortcuts, then account. Sign out last (law 11). */
export default function Profile() {
  const { me, signOut } = useAuth();
  const { area } = useArea();
  const web = (path: string) => void WebBrowser.openBrowserAsync(`${API_URL}${path}`);
  const summary = useQuery({ queryKey: ['me-profile', me?.id], enabled: !!me?.role, queryFn: () => api<ProfileSummary>('/me/profile') });

  const title = <T variant="heading" style={{ paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.md }}>Profile</T>;
  const account = (
    <>
      <ListGroup title="Account">
        <ListRow icon="create-outline" label="Edit profile" value="On the web" onPress={() => web('/dashboard')} />
        <ListRow icon="location-outline" label="Your area" value={area?.label ?? 'Not set'} onPress={() => router.push('/area')} />
        <ListRow icon="settings-outline" label="Settings" onPress={() => router.push('/settings')} />
      </ListGroup>
      <ListGroup>
        <ListRow icon="log-out-outline" label="Sign out" danger onPress={() => void signOut()} />
      </ListGroup>
    </>
  );

  if (!me) {
    return (
      <Screen header={title}>
        <SignInPrompt icon="person-outline" title="Welcome to Xera" body="Sign in to book pros, chat with stores and get price alerts." />
        <View style={{ marginTop: space.lg }}>
          <ListGroup>
            <ListRow icon="location-outline" label="Your area" value={area?.label ?? 'Not set'} onPress={() => router.push('/area')} />
            <ListRow icon="settings-outline" label="Settings" onPress={() => router.push('/settings')} />
          </ListGroup>
        </View>
      </Screen>
    );
  }

  const kind: ProfileKind = kindOf(summary.data, me.role);
  return (
    <Screen contentStyle={{ gap: space.xl }} header={title} refreshing={summary.isRefetching} onRefresh={() => void summary.refetch()}>
      <View style={{ paddingHorizontal: space.lg }}>
        <ProfileHero me={me} kind={kind} summary={summary.data} loading={summary.isPending} web={web} />
      </View>
      <ProfileShortcuts me={me} kind={kind} summary={summary.data} web={web} />
      {account}
    </Screen>
  );
}

