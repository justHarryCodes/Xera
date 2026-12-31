import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import type Redis from "ioredis";

/**
 * Email codes: 6 digits, stored in Redis only as an HMAC, single use, short-lived.
 * Each code has a purpose ("signup" proves the email is yours, once; "reset" sets a new
 * password), and a code for one purpose never works for the other.
 * The code itself only ever leaves the server in the email: no response, log (outside dev)
 * or page contains it. Framework-free so it can be unit-tested with an in-memory Redis.
 */

export type OtpPurpose = "signup" | "reset";

export type OtpConfig = {
  redis: Redis;
  secret: string;
  ttlSeconds: number; // code validity and resend cooldown
  sendCode: (email: string, code: string, ttlSeconds: number, purpose: OtpPurpose) => Promise<void>;
  maxAttempts?: number; // wrong guesses allowed per code
  maxPerEmailPerHour?: number;
  maxPerIpPerHour?: number;
};

export type RequestResult =
  | { ok: true; cooldownSeconds: number; expiresInSeconds: number }
  | { ok: false; error: "COOLDOWN" | "RATE_LIMITED"; retryAfterSeconds: number };

export type VerifyResult =
  | { ok: true }
  | { ok: false; error: "EXPIRED" | "INVALID" | "TOO_MANY_ATTEMPTS"; attemptsLeft?: number };

const HOUR = 3600;

const keys = {
  code: (p: OtpPurpose, email: string) => `otp:${p}:${email}`,
  cooldown: (p: OtpPurpose, email: string) => `otp:${p}:cooldown:${email}`,
  emailCount: (email: string) => `otp:count:${email}`, // shared by both purposes
  ipCount: (ip: string) => `otp:ip:${ip}`,
};

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

/** Atomically bump the attempt counter of a live code; returns [exists, attempts, hash]. */
const BUMP_ATTEMPTS = `
if redis.call('EXISTS', KEYS[1]) == 0 then return {0, 0, ''} end
local a = redis.call('HINCRBY', KEYS[1], 'attempts', 1)
local h = redis.call('HGET', KEYS[1], 'h')
return {1, a, h}
`;

export function createOtpService(cfg: OtpConfig) {
  const {
    redis,
    secret,
    ttlSeconds,
    sendCode,
    maxAttempts = 5,
    maxPerEmailPerHour = 5,
    maxPerIpPerHour = 20,
  } = cfg;

  // Bind the hash to the purpose and email so a code can't be replayed elsewhere.
  const hash = (p: OtpPurpose, email: string, code: string) =>
    createHmac("sha256", secret).update(`${p}:${email}:${code}`).digest("hex");

  /** Increments an hourly counter; returns the new count and its remaining TTL. */
  async function bump(key: string) {
    const [[, count], [, ttl]] = (await redis
      .multi()
      .incr(key)
      .ttl(key)
      .exec()) as [[null, number], [null, number]];
    if (ttl < 0) await redis.expire(key, HOUR);
    return { count, ttl: ttl < 0 ? HOUR : ttl };
  }

  async function request(purpose: OtpPurpose, rawEmail: string, ip: string): Promise<RequestResult> {
    const email = normalizeEmail(rawEmail);

    // 1. Cooldown: one code per TTL window. Checked first so resend-spamming
    //    doesn't burn the hourly quota.
    const gotSlot = await redis.set(keys.cooldown(purpose, email), "1", "EX", ttlSeconds, "NX");
    if (!gotSlot) {
      const ttl = await redis.ttl(keys.cooldown(purpose, email));
      return { ok: false, error: "COOLDOWN", retryAfterSeconds: Math.max(ttl, 1) };
    }

    // 2. Hourly limits per email and per IP.
    const [byEmail, byIp] = await Promise.all([bump(keys.emailCount(email)), bump(keys.ipCount(ip))]);
    if (byEmail.count > maxPerEmailPerHour || byIp.count > maxPerIpPerHour) {
      await redis.del(keys.cooldown(purpose, email));
      const retry = byEmail.count > maxPerEmailPerHour ? byEmail.ttl : byIp.ttl;
      return { ok: false, error: "RATE_LIMITED", retryAfterSeconds: retry };
    }

    // 3. Issue the code. Overwrites any previous one: only the latest code works.
    const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
    await redis
      .multi()
      .del(keys.code(purpose, email))
      .hset(keys.code(purpose, email), "h", hash(purpose, email, code), "attempts", "0")
      .expire(keys.code(purpose, email), ttlSeconds)
      .exec();

    try {
      await sendCode(email, code, ttlSeconds, purpose);
    } catch (err) {
      // Let the user retry straight away if the email never went out.
      await redis.del(keys.code(purpose, email), keys.cooldown(purpose, email));
      throw err;
    }

    return { ok: true, cooldownSeconds: ttlSeconds, expiresInSeconds: ttlSeconds };
  }

  async function verify(purpose: OtpPurpose, rawEmail: string, code: string): Promise<VerifyResult> {
    const email = normalizeEmail(rawEmail);
    const key = keys.code(purpose, email);

    const [exists, attempts, stored] = (await redis.eval(BUMP_ATTEMPTS, 1, key)) as [number, number, string];
    if (!exists) return { ok: false, error: "EXPIRED" };

    if (attempts > maxAttempts) {
      await redis.del(key);
      return { ok: false, error: "TOO_MANY_ATTEMPTS" };
    }

    const a = Buffer.from(hash(purpose, email, code.trim()), "hex");
    const b = Buffer.from(stored, "hex");
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      if (attempts >= maxAttempts) {
        await redis.del(key);
        return { ok: false, error: "TOO_MANY_ATTEMPTS" };
      }
      return { ok: false, error: "INVALID", attemptsLeft: maxAttempts - attempts };
    }

    // Single use: if DEL removes nothing, a parallel request already consumed it.
    const deleted = await redis.del(key);
    if (deleted === 0) return { ok: false, error: "EXPIRED" };
    return { ok: true };
  }

  /** Throw away a live code (e.g. the sign-up it was for was abandoned). */
  async function discard(purpose: OtpPurpose, rawEmail: string) {
    await redis.del(keys.code(purpose, normalizeEmail(rawEmail)));
  }

  return { request, verify, discard };
}

export type OtpService = ReturnType<typeof createOtpService>;
