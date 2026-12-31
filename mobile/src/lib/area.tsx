import * as Location from 'expo-location';
import * as SecureStore from 'expo-secure-store';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Linking, Platform } from 'react-native';
import type { AreaQuery } from '@xera/api';

/** Where results are measured from: the phone's location or a chosen LGA. Remembered on the device. */
export type Area = { kind: 'gps'; lat: number; lng: number; label: string } | { kind: 'lga'; lga: number; label: string };

/** Location permission as the app sees it. `blocked` = refused and the system won't ask again. */
export type LocationPermission = 'undetermined' | 'granted' | 'denied' | 'blocked';

export type LocateResult = { ok: true } | { ok: false; reason: 'denied' | 'blocked' | 'unavailable'; message: string };

const KEY = 'xera.area';
const read = () => (Platform.OS === 'web' ? Promise.resolve(globalThis.localStorage?.getItem(KEY) ?? null) : SecureStore.getItemAsync(KEY));
const write = (v: string) => (Platform.OS === 'web' ? Promise.resolve(globalThis.localStorage?.setItem(KEY, v)) : SecureStore.setItemAsync(KEY, v));

type AreaState = {
  ready: boolean; // saved area and permission loaded
  area: Area | null;
  query: AreaQuery; // spread into API calls
  permission: LocationPermission | undefined;
  setArea: (a: Area) => void;
  /** Ask for permission (the system prompt) and use the phone's position. */
  locateMe: () => Promise<LocateResult>;
  /** For `blocked`: the phone's settings page for this app. */
  openSettings: () => void;
};

const AreaContext = createContext<AreaState | null>(null);

const toPermission = (p: Location.LocationPermissionResponse): LocationPermission =>
  p.granted ? 'granted' : p.status === 'undetermined' ? 'undetermined' : p.canAskAgain ? 'denied' : 'blocked';

/** "Surulere, Lagos" from the phone's geocoder (iOS/Android only); "Near you" otherwise. */
async function placeName(lat: number, lng: number): Promise<string> {
  if (Platform.OS === 'web') return 'Near you';
  try {
    const [a] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
    const local = a?.district ?? a?.subregion ?? a?.city;
    const state = a?.region?.replace(/ State$/i, '');
    return [local, state && state !== local ? state : null].filter(Boolean).join(', ') || 'Near you';
  } catch {
    return 'Near you';
  }
}

async function currentPosition() {
  return Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
}

export function AreaProvider({ children }: { children: ReactNode }) {
  const [area, setAreaState] = useState<Area | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [permission, setPermission] = useState<LocationPermission | undefined>(undefined);

  const save = (a: Area) => {
    setAreaState(a);
    void write(JSON.stringify(a));
  };

  useEffect(() => {
    (async () => {
      let saved: Area | null = null;
      try {
        const raw = await read();
        if (raw) saved = JSON.parse(raw) as Area;
      } catch {
        /* ignore a bad saved value */
      }
      setAreaState(saved);
      setLoaded(true);

      // Check (never prompt) at start. If "near me" is on and still allowed, refresh it quietly.
      try {
        const perm = toPermission(await Location.getForegroundPermissionsAsync());
        setPermission(perm);
        if (perm === 'granted' && saved?.kind === 'gps') {
          const { latitude: lat, longitude: lng } = (await currentPosition()).coords;
          save({ kind: 'gps', lat, lng, label: await placeName(lat, lng) });
        }
      } catch {
        setPermission((p) => p ?? 'undetermined');
      }
    })();
  }, []);

  const value = useMemo<AreaState>(() => ({
    ready: loaded && permission !== undefined,
    area,
    query: !area ? {} : area.kind === 'gps' ? { lat: round(area.lat), lng: round(area.lng) } : { lga: area.lga },
    permission,
    setArea: save,
    openSettings: () => void Linking.openSettings(),
    locateMe: async () => {
      let p: Location.LocationPermissionResponse;
      try {
        p = await Location.requestForegroundPermissionsAsync();
      } catch {
        return { ok: false, reason: 'unavailable', message: "This device can't share its location. Pick your area instead." };
      }
      const perm = toPermission(p);
      setPermission(perm);
      if (perm === 'blocked') return { ok: false, reason: 'blocked', message: 'Location is turned off for Xera. Turn it on in Settings, or pick your area.' };
      if (perm !== 'granted') return { ok: false, reason: 'denied', message: 'No problem. Pick your area instead.' };
      try {
        const pos = await currentPosition();
        const { latitude: lat, longitude: lng } = pos.coords;
        save({ kind: 'gps', lat, lng, label: await placeName(lat, lng) });
        return { ok: true };
      } catch {
        return { ok: false, reason: 'unavailable', message: "Couldn't find your location. Check that location services are on, or pick your area." };
      }
    },
  }), [area, loaded, permission]);

  return <AreaContext.Provider value={value}>{children}</AreaContext.Provider>;
}

// ~100 m: enough for "near me", without sending an exact position.
const round = (n: number) => Math.round(n * 1000) / 1000;

export function useArea() {
  const ctx = useContext(AreaContext);
  if (!ctx) throw new Error('useArea must be used inside <AreaProvider>');
  return ctx;
}
