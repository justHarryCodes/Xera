import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Alert, Platform, View } from 'react-native';
import { ListGroup, ListRow, Screen, T, TopBar } from '@/components/ui';
import { useArea } from '@/lib/area';
import { useAuth } from '@/lib/auth';
import { resetIntro } from '@/lib/prefs';
import { space } from '@/theme';

/** Only settings that do something today (law 19). */
export default function Settings() {
  const { me, signOut } = useAuth();
  const { area } = useArea();
  const confirmSignOut = () => {
    if (Platform.OS === 'web') return void signOut().then(() => router.replace('/'));
    Alert.alert('Sign out?', 'You can sign back in any time with your email and password.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => void signOut().then(() => router.replace('/')) },
    ]);
  };
  return (
    <Screen header={<TopBar back title="Settings" />} contentStyle={{ gap: space.xl, paddingTop: space.sm }}>
      {me && (
        <ListGroup title="Sign-in">
          <ListRow icon="mail-outline" label="Email" value={me.email} />
          <ListRow icon="key-outline" label="Change password" onPress={() => router.push({ pathname: '/sign-in', params: { mode: 'forgot' } })} />
        </ListGroup>
      )}
      <ListGroup title="App">
        <ListRow icon="location-outline" label="Your area" value={area?.label ?? 'Not set'} onPress={() => router.push('/area')} />
        <ListRow icon="play-circle-outline" label="Show the welcome tour" onPress={() => { resetIntro(); router.replace('/welcome'); }} />
      </ListGroup>
      {me && (
        <ListGroup>
          <ListRow icon="log-out-outline" label="Sign out" danger onPress={confirmSignOut} />
        </ListGroup>
      )}
      <View style={{ alignItems: 'center' }}>
        <T variant="caption">Xera {Constants.expoConfig?.version ?? ''}</T>
      </View>
    </Screen>
  );
}
