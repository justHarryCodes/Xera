import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { env } from "../env";
import { redis } from "../redis";

/**
 * Opaque session tokens; Redis holds only the token's hash.
 * The web sends the token in an httpOnly cookie; the mobile app sends the same
 * kind of token as `Authorization: Bearer <token>` (kept in the device's secure storage).
 */

export const SESSION_COOKIE = "sid";
const SESSION_TTL = 60 * 60 * 24 * 30; // 30 days, sliding

type SessionData = { userId: string; createdAt: number };

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
const sessionKey = (hash: string) => `session:${hash}`;
const userSessionsKey = (userId: string) => `user:sessions:${userId}`;

/** Create a session and return its token (the mobile app stores it; the web puts it in a cookie). */
export async function issueSessionToken(userId: string): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  const hash = hashToken(token);
  const data: SessionData = { userId, createdAt: Date.now() };

  await redis()
    .multi()
    .set(sessionKey(hash), JSON.stringify(data), "EX", SESSION_TTL)
    .sadd(userSessionsKey(userId), hash)
    .expire(userSessionsKey(userId), SESSION_TTL)
    .exec();
  return token;
}

/** Web sign-in: new session in an httpOnly cookie. */
export async function createSession(userId: string) {
  const token = await issueSessionToken(userId);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: env().NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL,
  });
}

/** The request's session token: a Bearer header (mobile) or the session cookie (web). */
async function requestToken(): Promise<string | null> {
  const auth = (await headers()).get("authorization");
  const bearer = auth?.match(/^Bearer\s+([A-Za-z0-9_-]{20,})$/)?.[1];
  if (bearer) return bearer;
  return (await cookies()).get(SESSION_COOKIE)?.value ?? null;
}

/** Returns the session for the current request, refreshing its TTL. */
export async function getSession(): Promise<SessionData | null> {
  const token = await requestToken();
  if (!token) return null;

  const key = sessionKey(hashToken(token));
  const raw = await redis().get(key);
  if (!raw) return null;

  await redis().expire(key, SESSION_TTL);
  return JSON.parse(raw) as SessionData;
}

export async function destroySession() {
  const store = await cookies();
  const token = await requestToken();
  if (token) {
    const hash = hashToken(token);
    const raw = await redis().get(sessionKey(hash));
    const multi = redis().multi().del(sessionKey(hash));
    if (raw) multi.srem(userSessionsKey((JSON.parse(raw) as SessionData).userId), hash);
    await multi.exec();
  }
  store.delete(SESSION_COOKIE);
}

/** Log a user out everywhere (e.g. when an admin suspends them). */
export async function destroyAllSessions(userId: string) {
  const hashes = await redis().smembers(userSessionsKey(userId));
  if (hashes.length) await redis().del(...hashes.map(sessionKey));
  await redis().del(userSessionsKey(userId));
}
