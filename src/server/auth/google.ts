import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { prisma } from "../db/prisma";
import { env } from "../env";
import { redis } from "../redis";

/**
 * "Continue with Google" (OpenID Connect, authorization-code flow with PKCE).
 *
 * Web: /api/auth/google → Google → /api/auth/google/callback → session cookie.
 * App: the app opens /api/auth/google?app=<its redirect>&challenge=<S256 of a secret it keeps>
 *      in the system browser. The callback sends back a one-time code (60s) that only that app
 *      can swap for a session, because the swap needs the secret (POST /api/v1/auth/google/exchange).
 *
 * Google's ID token is checked for signature, issuer, audience, expiry, nonce and a verified email.
 */

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const JWKS = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
const STATE_TTL = 10 * 60;
const HANDOFF_TTL = 60;

export const GOOGLE_STATE_COOKIE = "g_state";

const b64url = (buf: Buffer) => buf.toString("base64url");
const s256 = (v: string) => b64url(createHash("sha256").update(v).digest());
const sha = (v: string) => createHash("sha256").update(v).digest("hex");

export class GoogleError extends Error {
  constructor(public code: "UNAVAILABLE" | "DENIED" | "INVALID" | "SUSPENDED", message: string) {
    super(message);
  }
}

export function googleConfigured() {
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } = env();
  return !!GOOGLE_CLIENT_ID && !!GOOGLE_CLIENT_SECRET;
}

const redirectUri = () => `${env().APP_URL}/api/auth/google/callback`;

/** Where the app may be sent back to: its own scheme, plus Expo Go's in development. */
export function allowedAppRedirect(raw: string | null): string | null {
  if (!raw || raw.length > 300) return null;
  try {
    const u = new URL(raw);
    if (u.protocol === "xera:") return raw;
    if (u.protocol === "exp:" && env().NODE_ENV !== "production") return raw;
  } catch {}
  return null;
}

type State = { verifier: string; nonce: string; next: string | null; app: { redirect: string; challenge: string } | null };

/** Build Google's sign-in URL and remember this attempt. Returns the state to pin in a cookie. */
export async function startGoogle(opts: { next: string | null; app: State["app"] }) {
  if (!googleConfigured()) throw new GoogleError("UNAVAILABLE", "Google sign-in isn't set up yet.");
  const state = b64url(randomBytes(24));
  const verifier = b64url(randomBytes(32));
  const nonce = b64url(randomBytes(16));
  const data: State = { verifier, nonce, next: opts.next, app: opts.app };
  await redis().set(`google:state:${sha(state)}`, JSON.stringify(data), "EX", STATE_TTL);

  const url = new URL(AUTH_URL);
  url.search = new URLSearchParams({
    client_id: env().GOOGLE_CLIENT_ID,
    redirect_uri: redirectUri(),
    response_type: "code",
    scope: "openid email profile",
    state,
    nonce,
    code_challenge: s256(verifier),
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  return { url: url.toString(), state };
}

/** Google came back: check everything, find or create the user. */
export async function finishGoogle(params: { state: string | null; code: string | null; error: string | null; cookieState: string | null }) {
  const { state, code, error, cookieState } = params;
  if (!state) throw new GoogleError("INVALID", "Sign-in link is invalid. Try again.");
  // getdel: each attempt can finish once.
  const raw = await redis().getdel(`google:state:${sha(state)}`);
  if (!raw) throw new GoogleError("INVALID", "That sign-in took too long. Try again.");
  const s = JSON.parse(raw) as State;
  // Web only: the browser that started must be the one finishing (stops login CSRF).
  // The app's flow is protected by PKCE on the hand-off instead.
  if (!s.app && (!cookieState || !safeEqual(cookieState, state))) throw new GoogleError("INVALID", "Sign-in link is invalid. Try again.");
  if (error || !code) return { s, error: new GoogleError("DENIED", "Google sign-in was cancelled.") };

  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env().GOOGLE_CLIENT_ID,
      client_secret: env().GOOGLE_CLIENT_SECRET,
      redirect_uri: redirectUri(),
      grant_type: "authorization_code",
      code_verifier: s.verifier,
    }),
  });
  const tokens = (await res.json().catch(() => ({}))) as { id_token?: string };
  if (!res.ok || !tokens.id_token) return { s, error: new GoogleError("INVALID", "Google didn't confirm your account. Try again.") };

  const { payload } = await jwtVerify(tokens.id_token, JWKS, {
    issuer: ["https://accounts.google.com", "accounts.google.com"],
    audience: env().GOOGLE_CLIENT_ID,
  });
  if (payload.nonce !== s.nonce) return { s, error: new GoogleError("INVALID", "Sign-in check failed. Try again.") };
  if (payload.email_verified !== true || typeof payload.email !== "string" || !payload.sub) {
    return { s, error: new GoogleError("INVALID", "Your Google account's email isn't verified.") };
  }
  const user = await userForGoogle(payload.sub, payload.email, typeof payload.name === "string" ? payload.name : null);
  return { s, user };
}

/** Linked account first; else the account with that email (Google has verified it); else a new one. */
async function userForGoogle(sub: string, rawEmail: string, name: string | null) {
  const email = rawEmail.trim().toLowerCase();
  const db = prisma();
  const now = new Date();
  const select = { id: true, role: true, status: true } as const;
  let user = await db.user.findUnique({ where: { googleSub: sub }, select });
  if (!user) {
    const byEmail = await db.user.findUnique({ where: { email }, select: { ...select, emailVerifiedAt: true, googleSub: true } });
    if (byEmail?.googleSub) throw new GoogleError("INVALID", "This email is linked to a different Google account.");
    user = byEmail
      ? await db.user.update({ where: { id: byEmail.id }, data: { googleSub: sub, emailVerifiedAt: byEmail.emailVerifiedAt ?? now }, select })
      : await db.user.create({ data: { email, googleSub: sub, emailVerifiedAt: now, fullName: name }, select });
  }
  if (user.status !== "ACTIVE") throw new GoogleError("SUSPENDED", "This account has been suspended.");
  await db.user.update({ where: { id: user.id }, data: { lastLoginAt: now } });
  return { id: user.id, role: user.role };
}

/** App flow: a 60-second, single-use code the app swaps (with its PKCE secret) for a session. */
export async function issueHandoff(userId: string, challenge: string) {
  const code = b64url(randomBytes(32));
  await redis().set(`google:handoff:${sha(code)}`, JSON.stringify({ userId, challenge }), "EX", HANDOFF_TTL);
  return code;
}

export async function redeemHandoff(code: string, verifier: string): Promise<string | null> {
  const raw = await redis().getdel(`google:handoff:${sha(code)}`);
  if (!raw) return null;
  const h = JSON.parse(raw) as { userId: string; challenge: string };
  return safeEqual(s256(verifier), h.challenge) ? h.userId : null;
}

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
