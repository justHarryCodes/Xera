import Constants from 'expo-constants';
import type { ApiResponse } from '@xera/api';

/**
 * The Xera API (the web app's /api/v1).
 * Base URL: EXPO_PUBLIC_API_URL, or in development the computer running Metro on port 3000.
 */
function baseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL;
  if (configured) return configured.replace(/\/$/, '');
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  return `http://${host ?? 'localhost'}:3000`;
}

export const API_URL = baseUrl();

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details: Record<string, unknown> = {}) {
    super(message);
  }
}

let token: string | null = null;
let onUnauthorized: (() => void) | null = null;

/** Set by the auth provider: the bearer token to send, and what to do when it stops working. */
export function configureApi(opts: { token: string | null; onUnauthorized?: () => void }) {
  token = opts.token;
  if (opts.onUnauthorized) onUnauthorized = opts.onUnauthorized;
}

type Query = Record<string, string | number | boolean | null | undefined>;

export function withQuery(path: string, query: Query = {}) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) if (v != null && v !== '' && v !== false) params.set(k, String(v));
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}

/** Call the API. Returns `data` or throws ApiError (status 0 = network problem). */
export async function api<T>(path: string, init: { method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'; body?: unknown; query?: Query } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api/v1${withQuery(path, init.query)}`, {
      method: init.method ?? 'GET',
      headers: {
        Accept: 'application/json',
        ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'NETWORK', "Can't reach Xera. Check your connection and try again.");
  }
  const json = (await res.json().catch(() => null)) as ApiResponse<T> | null;
  if (json && 'data' in json && res.ok) return json.data;
  const err = json && 'error' in json ? json.error : { code: 'HTTP_' + res.status, message: 'Something went wrong. Please try again.' };
  if (res.status === 401 && token) onUnauthorized?.();
  const { code, message, ...details } = err;
  throw new ApiError(res.status, code, message, details);
}
