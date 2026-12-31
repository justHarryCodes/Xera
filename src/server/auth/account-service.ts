import { createHash, randomBytes } from "node:crypto";
import type Redis from "ioredis";
import { normalizeEmail, type OtpService, type RequestResult } from "./otp-service";

/**
 * Email + password accounts. Framework-free (everything it touches is passed in) so the
 * rules can be unit-tested.
 *
 * - Sign up: email + password → a 6-digit code is emailed once to prove the address is
 *   theirs → the account is created already verified. Nothing is written to the database
 *   before the code is right.
 * - Sign in: email + password. No code.
 * - Forgot password: a code is emailed → new password → every other session is signed out.
 *
 * Nothing here tells a caller whether an email has an account: sign-up, reset and sign-in
 * answer the same way either way (the account owner gets an email instead).
 */

export type AccountUser = {
  id: string;
  role: string | null;
  status: string;
  emailVerifiedAt: Date | null;
  passwordHash: string | null;
};

export type AccountDeps = {
  redis: Redis;
  otp: OtpService;
  ttlSeconds: number; // code validity = resend cooldown
  users: {
    findByEmail: (email: string) => Promise<AccountUser | null>;
    create: (email: string, passwordHash: string) => Promise<{ id: string; role: string | null }>;
    setPassword: (userId: string, passwordHash: string) => Promise<void>;
    touchLogin: (userId: string) => Promise<void>;
  };
  hashPassword: (password: string) => Promise<string>;
  verifyPassword: (hash: string, password: string) => Promise<boolean>;
  /** Told to the real owner when someone tries to sign up with their email. */
  sendAccountExists: (email: string) => Promise<void>;
  signOutEverywhere: (userId: string) => Promise<void>;
  maxLoginFailures?: number; // per email, per window
  maxLoginsPerIp?: number; // attempts per IP, per window
  loginWindowSeconds?: number;
  signupTtlSeconds?: number; // how long a started sign-up waits for its code
};

export type StartResult =
  | { ok: true; expiresInSeconds: number; signupId?: string }
  | { ok: false; error: "COOLDOWN" | "RATE_LIMITED"; retryAfterSeconds: number };

export type SignedIn = { ok: true; user: { id: string; role: string | null } };
export type CodeError = { ok: false; error: "EXPIRED" | "INVALID" | "TOO_MANY_ATTEMPTS"; attemptsLeft?: number };
export type CompleteSignUpResult = SignedIn | CodeError | { ok: false; error: "ACCOUNT_EXISTS" };
export type SignInResult = SignedIn | { ok: false; error: "INVALID_CREDENTIALS" | "LOCKED" | "SUSPENDED"; retryAfterSeconds?: number };
export type ResetResult = SignedIn | CodeError | { ok: false; error: "SUSPENDED" };

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export function createAccountService(d: AccountDeps) {
  const {
    redis, otp, users, ttlSeconds,
    maxLoginFailures = 5, maxLoginsPerIp = 30, loginWindowSeconds = 15 * 60, signupTtlSeconds = 30 * 60,
  } = d;

  // A real hash of a random password, so a sign-in for an unknown email costs the same time.
  let dummy: Promise<string> | undefined;
  const dummyHash = () => (dummy ??= d.hashPassword(randomBytes(16).toString("hex")));

  const keys = {
    pending: (signupId: string) => `signup:${sha(signupId)}`,
    fakeCooldown: (purpose: string, email: string) => `otp:${purpose}:cooldown:${email}`,
    notice: (email: string) => `signup:notice:${email}`,
    loginFail: (email: string) => `login:fail:${email}`,
    loginIp: (ip: string) => `login:ip:${ip}`,
  };

  /** Same cooldown behaviour as a real code, for emails we won't send a code to. */
  async function lookAlike(purpose: "signup" | "reset", email: string): Promise<StartResult> {
    const key = keys.fakeCooldown(purpose, email);
    if (!(await redis.set(key, "1", "EX", ttlSeconds, "NX"))) {
      return { ok: false, error: "COOLDOWN", retryAfterSeconds: Math.max(await redis.ttl(key), 1) };
    }
    return { ok: true, expiresInSeconds: ttlSeconds };
  }

  const asStart = (r: RequestResult): StartResult =>
    r.ok ? { ok: true, expiresInSeconds: r.expiresInSeconds } : { ok: false, error: r.error, retryAfterSeconds: r.retryAfterSeconds };

  async function startSignUp(rawEmail: string, password: string, ip: string): Promise<StartResult> {
    const email = normalizeEmail(rawEmail);
    // Hash first in every case, so the time taken doesn't reveal whether the account exists.
    const passwordHash = await d.hashPassword(password);
    const signupId = randomBytes(24).toString("base64url");
    const existing = await users.findByEmail(email);

    if (existing?.emailVerifiedAt) {
      const r = await lookAlike("signup", email);
      // One "you already have an account" email per hour at most.
      if (r.ok && (await redis.set(keys.notice(email), "1", "EX", 3600, "NX"))) await d.sendAccountExists(email);
      return r.ok ? { ...r, signupId } : r;
    }

    const r = await otp.request("signup", email, ip);
    if (!r.ok) return asStart(r);
    // The password waits here, hashed, until the code proves the email. It's bound to this
    // attempt's id, so someone else starting a sign-up for the same email can't swap it.
    await redis.set(keys.pending(signupId), JSON.stringify({ email, passwordHash }), "EX", signupTtlSeconds);
    return { ok: true, expiresInSeconds: r.expiresInSeconds, signupId };
  }

  async function completeSignUp(signupId: string, rawEmail: string, code: string): Promise<CompleteSignUpResult> {
    const email = normalizeEmail(rawEmail);
    const raw = await redis.get(keys.pending(signupId));
    const pending = raw ? (JSON.parse(raw) as { email: string; passwordHash: string }) : null;
    if (!pending || pending.email !== email) {
      // Still count the guess against the live code, so this path can't be used to probe.
      const v = await otp.verify("signup", email, "______");
      return v.ok ? { ok: false, error: "EXPIRED" } : { ok: false, error: v.error === "INVALID" ? "EXPIRED" : v.error };
    }

    const v = await otp.verify("signup", email, code);
    if (!v.ok) return { ok: false, error: v.error, attemptsLeft: v.attemptsLeft };
    await redis.del(keys.pending(signupId));

    const existing = await users.findByEmail(email);
    if (existing?.emailVerifiedAt) return { ok: false, error: "ACCOUNT_EXISTS" };
    const user = existing
      ? (await users.setPassword(existing.id, pending.passwordHash), { id: existing.id, role: existing.role })
      : await users.create(email, pending.passwordHash);
    await users.touchLogin(user.id);
    return { ok: true, user };
  }

  async function signIn(rawEmail: string, password: string, ip: string): Promise<SignInResult> {
    const email = normalizeEmail(rawEmail);
    const failKey = keys.loginFail(email);
    const ipKey = keys.loginIp(ip);

    const [[, ipCount]] = (await redis.multi().incr(ipKey).expire(ipKey, loginWindowSeconds, "NX").exec()) as [[null, number]];
    const fails = Number((await redis.get(failKey)) ?? 0);
    if (ipCount > maxLoginsPerIp || fails >= maxLoginFailures) {
      const ttl = await redis.ttl(fails >= maxLoginFailures ? failKey : ipKey);
      return { ok: false, error: "LOCKED", retryAfterSeconds: Math.max(ttl, 1) };
    }

    const user = await users.findByEmail(email);
    const good = await d.verifyPassword(user?.passwordHash ?? (await dummyHash()), password);
    if (!user?.passwordHash || !good) {
      await redis.multi().incr(failKey).expire(failKey, loginWindowSeconds, "NX").exec();
      return { ok: false, error: "INVALID_CREDENTIALS" };
    }
    await redis.del(failKey);
    if (user.status !== "ACTIVE") return { ok: false, error: "SUSPENDED" };
    await users.touchLogin(user.id);
    return { ok: true, user: { id: user.id, role: user.role } };
  }

  async function startReset(rawEmail: string, ip: string): Promise<StartResult> {
    const email = normalizeEmail(rawEmail);
    const user = await users.findByEmail(email);
    if (!user || user.status !== "ACTIVE") return lookAlike("reset", email);
    return asStart(await otp.request("reset", email, ip));
  }

  async function completeReset(rawEmail: string, code: string, newPassword: string): Promise<ResetResult> {
    const email = normalizeEmail(rawEmail);
    const v = await otp.verify("reset", email, code);
    if (!v.ok) return { ok: false, error: v.error, attemptsLeft: v.attemptsLeft };
    const user = await users.findByEmail(email);
    if (!user) return { ok: false, error: "EXPIRED" };
    if (user.status !== "ACTIVE") return { ok: false, error: "SUSPENDED" };
    await users.setPassword(user.id, await d.hashPassword(newPassword));
    await d.signOutEverywhere(user.id); // a new password ends every old session
    await redis.del(keys.loginFail(email));
    await users.touchLogin(user.id);
    return { ok: true, user: { id: user.id, role: user.role } };
  }

  return { startSignUp, completeSignUp, signIn, startReset, completeReset };
}

export type AccountService = ReturnType<typeof createAccountService>;
