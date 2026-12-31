import * as SecureStore from 'expo-secure-store';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import type { AuthData, Me } from '@xera/api';
import { api, configureApi } from './api';

const TOKEN_KEY = 'xera.session';

// SecureStore is native-only; the web build keeps the token for the tab's lifetime.
const store = {
  get: () => (Platform.OS === 'web' ? Promise.resolve(null) : SecureStore.getItemAsync(TOKEN_KEY)),
  set: (v: string) => (Platform.OS === 'web' ? Promise.resolve() : SecureStore.setItemAsync(TOKEN_KEY, v)),
  clear: () => (Platform.OS === 'web' ? Promise.resolve() : SecureStore.deleteItemAsync(TOKEN_KEY)),
};

type Auth = {
  ready: boolean; // token read from storage
  me: Me | null;
  signIn: (data: AuthData) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [token, setToken] = useState<string | null | undefined>(undefined);

  const forget = useCallback(async () => {
    await store.clear();
    configureApi({ token: null });
    setToken(null);
    qc.clear();
  }, [qc]);

  useEffect(() => {
    store.get().then((t) => {
      configureApi({ token: t, onUnauthorized: () => void forget() });
      setToken(t);
    });
  }, [forget]);

  const meQuery = useQuery({
    queryKey: ['me'],
    queryFn: () => api<Me>('/me'),
    enabled: !!token,
    refetchInterval: 60_000, // keeps tab badges fresh
  });

  const value = useMemo<Auth>(() => ({
    ready: token !== undefined,
    me: token ? meQuery.data ?? null : null,
    signIn: async ({ token: t, user }) => {
      await store.set(t);
      configureApi({ token: t });
      qc.setQueryData(['me'], user);
      setToken(t);
    },
    signOut: async () => {
      await api('/auth/logout', { method: 'POST' }).catch(() => undefined);
      await forget();
    },
  }), [token, meQuery.data, qc, forget]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
