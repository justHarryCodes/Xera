import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack, router, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from '@/lib/auth';
import { AreaProvider, useArea } from '@/lib/area';
import { loadPrefs, usePrefs } from '@/lib/prefs';
import { color } from '@/theme';

SplashScreen.preventAutoHideAsync();
void loadPrefs();

/**
 * First-run routing:
 * - never opened before → welcome tour;
 * - no area and never asked about location → location permission step;
 * - signed in but no role yet → role setup;
 * - otherwise the tabs.
 */
const FLOW = ['welcome', 'location', 'area', 'sign-in', 'setup', 'auth'];
function useFirstRun(ready: boolean) {
  const { me } = useAuth();
  const { area, ready: areaReady } = useArea();
  const prefs = usePrefs();
  const segments = useSegments();
  const at = segments[0] as string | undefined;
  const loaded = ready && areaReady && prefs !== undefined;
  useEffect(() => {
    if (!loaded) return;
    if (!prefs.intro && at !== 'welcome') router.replace('/welcome');
    else if (prefs.intro && !prefs.location && !area && !FLOW.includes(at ?? '')) router.replace('/location');
    else if (me && me.role == null && at !== 'setup' && at !== 'location' && at !== 'area') router.replace('/setup');
  }, [loaded, prefs, area, me, at]);
  return loaded;
}

function Root() {
  const { ready } = useAuth();
  const loaded = useFirstRun(ready);
  useEffect(() => {
    if (loaded) SplashScreen.hideAsync();
  }, [loaded]);
  if (!loaded) return null;
  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false, // screens draw their own TopBar
          contentStyle: { backgroundColor: color.bg },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="welcome" options={{ animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="location" options={{ animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="setup" options={{ animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="sign-in" options={{ presentation: 'modal' }} />
        <Stack.Screen name="area" options={{ presentation: 'modal' }} />
        <Stack.Screen name="job-filters" options={{ presentation: 'modal' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } }));
  return (
    <QueryClientProvider client={client}>
      <AuthProvider>
        <AreaProvider>
          <Root />
        </AreaProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
