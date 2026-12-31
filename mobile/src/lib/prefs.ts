import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

/**
 * Small on-device flags (not secrets). Native: SecureStore. Web: localStorage.
 * - intro: the welcome tour has been seen
 * - location: we've asked about location once (so we never nag)
 */
type Flag = 'intro' | 'location';
const KEYS: Record<Flag, string> = { intro: 'xera.intro-seen', location: 'xera.location-asked' };
const flags: Partial<Record<Flag, boolean>> = {};
let loaded = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

const read = async (k: string) => (Platform.OS === 'web' ? globalThis.localStorage?.getItem(k) : SecureStore.getItemAsync(k));
const write = async (k: string, v: string) => (Platform.OS === 'web' ? globalThis.localStorage?.setItem(k, v) : SecureStore.setItemAsync(k, v));

export async function loadPrefs() {
  for (const f of Object.keys(KEYS) as Flag[]) flags[f] = (await read(KEYS[f]).catch(() => null)) === '1';
  loaded = true;
  emit();
}

function set(f: Flag, on: boolean) {
  flags[f] = on;
  emit();
  void write(KEYS[f], on ? '1' : '0').catch(() => undefined);
}

export const markIntroSeen = () => set('intro', true);
export const markLocationAsked = () => set('location', true);
/** For "Show the welcome tour" in Settings. */
export const resetIntro = () => set('intro', false);

// Snapshot must be stable between changes: rebuild it only on emit.
let snapshot: { intro?: boolean; location?: boolean } | undefined;
listeners.add(() => { snapshot = loaded ? { ...flags } : undefined; });

/** undefined while loading, then the flags. */
export function usePrefs() {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => snapshot,
    () => snapshot,
  );
}

/** undefined while loading, then true/false. */
export const useIntroSeen = () => usePrefs()?.intro;
