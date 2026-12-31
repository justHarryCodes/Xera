import * as Crypto from 'expo-crypto';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import type { AuthData, GoogleExchangeBody } from '@xera/api';
import { api, API_URL, ApiError } from './api';

/**
 * "Continue with Google" for the app. Google's page opens in the system browser (never a
 * web view, so the app can't see the Google password). Xera's server talks to Google and
 * sends back a one-time code; the app swaps it for a session using a secret (PKCE verifier)
 * that never left the phone, so an app that intercepts the redirect can't use it.
 */

const b64url = (b64: string) => b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const bytesToB64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));

const MESSAGES: Record<string, string> = {
  UNAVAILABLE: "Google sign-in isn't available yet. Use your email and password.",
  DENIED: 'Google sign-in was cancelled.',
  SUSPENDED: 'This account has been suspended.',
};

/** Resolves with a session, or null if the person closed the browser. */
export async function signInWithGoogle(): Promise<AuthData | null> {
  const verifier = b64url(bytesToB64(Crypto.getRandomBytes(32)));
  const challenge = b64url(await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, verifier, { encoding: Crypto.CryptoEncoding.BASE64 }));
  const redirect = Linking.createURL('auth/google'); // xera://auth/google (exp://… in Expo Go)
  const url = `${API_URL}/api/auth/google?app=${encodeURIComponent(redirect)}&challenge=${challenge}`;

  const result = await WebBrowser.openAuthSessionAsync(url, redirect);
  if (result.type !== 'success') return null;
  const { queryParams } = Linking.parse(result.url);
  const error = typeof queryParams?.error === 'string' ? queryParams.error : null;
  const code = typeof queryParams?.code === 'string' ? queryParams.code : null;
  if (error || !code) throw new ApiError(400, error ?? 'INVALID', MESSAGES[error ?? ''] ?? "Google sign-in didn't work. Try again.");
  return api<AuthData>('/auth/google/exchange', { method: 'POST', body: { code, verifier } satisfies GoogleExchangeBody });
}
