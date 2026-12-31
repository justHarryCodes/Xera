import { createHash } from "node:crypto";
import RedisMock from "ioredis-mock";
import type Redis from "ioredis";
import { beforeEach, describe, expect, it } from "vitest";
import { createAccountService, type AccountUser } from "@/server/auth/account-service";
import { createOtpService } from "@/server/auth/otp-service";
import { signUpSchema } from "@/lib/validation/auth";

const IP = "1.2.3.4";
const PASSWORD = "plantain-and-stew-42";
const fakeHash = (p: string) => "h:" + createHash("sha256").update(p).digest("hex");

function setup() {
  const redis = new RedisMock() as unknown as Redis;
  const mail: { to: string; code?: string; purpose?: string; notice?: boolean }[] = [];
  const otp = createOtpService({
    redis, secret: "test-secret-test-secret", ttlSeconds: 60,
    sendCode: async (to, code, _ttl, purpose) => void mail.push({ to, code, purpose }),
  });
  const db = new Map<string, AccountUser & { email: string }>();
  const signedOut: string[] = [];
  let n = 0;
  const service = createAccountService({
    redis, otp, ttlSeconds: 60,
    // Fake hashing keeps the tests fast; the real one is Argon2id.
    hashPassword: async (p) => fakeHash(p),
    verifyPassword: async (h, p) => h === fakeHash(p),
    sendAccountExists: async (to) => void mail.push({ to, notice: true }),
    signOutEverywhere: async (id) => void signedOut.push(id),
    users: {
      findByEmail: async (email) => db.get(email) ?? null,
      create: async (email, passwordHash) => {
        const u = { id: `u${++n}`, email, role: null, status: "ACTIVE", emailVerifiedAt: new Date(), passwordHash };
        db.set(email, u);
        return { id: u.id, role: null };
      },
      setPassword: async (id, hash) => {
        for (const u of db.values()) if (u.id === id) { u.passwordHash = hash; u.emailVerifiedAt ??= new Date(); }
      },
      touchLogin: async () => {},
    },
  });
  const lastCode = () => mail.filter((m) => m.code).at(-1)!.code!;
  return { redis, service, db, mail, signedOut, lastCode };
}

describe("accounts", () => {
  beforeEach(async () => {
    await (new RedisMock() as unknown as Redis).flushall();
  });

  it("creates the account only after the emailed code is entered, then signs in with the password", async () => {
    const { service, db, lastCode } = setup();
    const start = await service.startSignUp("Ada@Example.com", PASSWORD, IP);
    expect(start.ok).toBe(true);
    expect(db.size).toBe(0); // nothing stored before the email is proven
    const signupId = start.ok ? start.signupId! : "";

    const done = await service.completeSignUp(signupId, "ada@example.com", lastCode());
    expect(done.ok).toBe(true);
    expect(db.get("ada@example.com")?.emailVerifiedAt).toBeInstanceOf(Date);

    expect((await service.signIn("ada@example.com", PASSWORD, IP)).ok).toBe(true);
    expect(await service.signIn("ada@example.com", "wrong-password", IP)).toEqual({ ok: false, error: "INVALID_CREDENTIALS" });
  });

  it("never returns or stores the code or the plain password", async () => {
    const { service, redis, lastCode } = setup();
    const start = await service.startSignUp("ada@example.com", PASSWORD, IP);
    const everything = JSON.stringify(start) + JSON.stringify(await Promise.all((await redis.keys("*")).map(async (k) => [k, await redis.type(k) === "hash" ? await redis.hgetall(k) : await redis.get(k)])));
    expect(everything).not.toContain(lastCode());
    expect(everything).not.toContain(PASSWORD);
  });

  it("only uses the password from the sign-up attempt that owns the code", async () => {
    const { service, db, lastCode } = setup();
    const owner = await service.startSignUp("ada@example.com", PASSWORD, IP);
    // Someone else starts a sign-up for the same email with their password (blocked by the cooldown here,
    // but even when it isn't, their attempt id can't be completed without the code from Ada's inbox).
    const other = await service.startSignUp("ada@example.com", "attacker-password-1", "9.9.9.9");
    expect(other.ok).toBe(false);
    const done = await service.completeSignUp(owner.ok ? owner.signupId! : "", "ada@example.com", lastCode());
    expect(done.ok).toBe(true);
    expect(db.get("ada@example.com")?.passwordHash).toBe(fakeHash(PASSWORD));
  });

  it("answers a sign-up for an existing email exactly like a new one, and tells the owner", async () => {
    const { service, mail, redis, lastCode } = setup();
    const s = await service.startSignUp("ada@example.com", PASSWORD, IP);
    await service.completeSignUp(s.ok ? s.signupId! : "", "ada@example.com", lastCode());

    await redis.del("otp:signup:cooldown:ada@example.com"); // a minute later
    const again = await service.startSignUp("ada@example.com", "another-password-9", IP);
    expect(again.ok && again.expiresInSeconds).toBe(60);
    expect(mail.at(-1)).toEqual({ to: "ada@example.com", notice: true });
  });

  it("gives the same error for an unknown email and a wrong password, and locks after 5 failures", async () => {
    const { service, lastCode } = setup();
    expect(await service.signIn("nobody@example.com", "whatever-123", IP)).toEqual({ ok: false, error: "INVALID_CREDENTIALS" });

    const s = await service.startSignUp("ada@example.com", PASSWORD, IP);
    await service.completeSignUp(s.ok ? s.signupId! : "", "ada@example.com", lastCode());
    for (let i = 0; i < 5; i++) await service.signIn("ada@example.com", "wrong", IP);
    const locked = await service.signIn("ada@example.com", PASSWORD, IP); // even the right password waits
    expect(locked.ok === false && locked.error).toBe("LOCKED");
  });

  it("resets a password with a reset code (a sign-up code doesn't work) and signs out other devices", async () => {
    const { service, signedOut, mail, lastCode } = setup();
    const s = await service.startSignUp("ada@example.com", PASSWORD, IP);
    const signupCode = lastCode();
    await service.completeSignUp(s.ok ? s.signupId! : "", "ada@example.com", signupCode);

    expect((await service.startReset("ada@example.com", IP)).ok).toBe(true);
    expect(mail.at(-1)?.purpose).toBe("reset");
    const bad = await service.completeReset("ada@example.com", signupCode, "new-password-77");
    expect(bad.ok).toBe(false);

    const ok = await service.completeReset("ada@example.com", lastCode(), "new-password-77");
    expect(ok.ok).toBe(true);
    expect(signedOut).toHaveLength(1);
    expect((await service.signIn("ada@example.com", PASSWORD, IP)).ok).toBe(false);
    expect((await service.signIn("ada@example.com", "new-password-77", IP)).ok).toBe(true);
  });

  it("doesn't reveal whether an email has an account when resetting", async () => {
    const { service, mail } = setup();
    expect(await service.startReset("nobody@example.com", IP)).toEqual({ ok: true, expiresInSeconds: 60 });
    expect(mail).toHaveLength(0);
    const again = await service.startReset("nobody@example.com", IP);
    expect(again.ok === false && again.error).toBe("COOLDOWN"); // same as a real account
  });
});

describe("password rules", () => {
  it("rejects short, common and email-based passwords", () => {
    const check = (password: string) => signUpSchema.safeParse({ email: "chinedu@example.com", password }).success;
    expect(check("short1")).toBe(false);
    expect(check("password123")).toBe(false);
    expect(check("chinedu2024!")).toBe(false);
    expect(check("aaaaaaaaaa")).toBe(false);
    expect(check("jollof rice at noon")).toBe(true);
  });
});
