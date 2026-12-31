import RedisMock from "ioredis-mock";
import type Redis from "ioredis";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createOtpService } from "@/server/auth/otp-service";

const EMAIL = "Ada@Example.com";
const IP = "1.2.3.4";

function setup(overrides: Partial<Parameters<typeof createOtpService>[0]> = {}) {
  const redis = new RedisMock() as unknown as Redis;
  const sent: { email: string; code: string }[] = [];
  const service = createOtpService({
    redis,
    secret: "test-secret-test-secret",
    ttlSeconds: 60,
    sendCode: async (email, code) => {
      sent.push({ email, code });
    },
    ...overrides,
  });
  return { redis, sent, service, lastCode: () => sent.at(-1)!.code };
}

describe("OTP service", () => {
  beforeEach(async () => {
    await (new RedisMock() as unknown as Redis).flushall();
  });

  it("sends a 6-digit code to the normalized email and accepts it once", async () => {
    const { service, sent, lastCode } = setup();
    const res = await service.request("signup", EMAIL, IP);
    expect(res).toEqual({ ok: true, cooldownSeconds: 60, expiresInSeconds: 60 });
    expect(sent[0].email).toBe("ada@example.com");
    expect(lastCode()).toMatch(/^\d{6}$/);

    expect(await service.verify("signup", "  ADA@example.com ", lastCode())).toEqual({ ok: true });
    // single use
    expect(await service.verify("signup", EMAIL, lastCode())).toEqual({ ok: false, error: "EXPIRED" });
  });

  it("stores only a hash of the code, with the TTL", async () => {
    const { service, redis, lastCode } = setup();
    await service.request("signup", EMAIL, IP);
    const stored = await redis.hgetall("otp:signup:ada@example.com");
    expect(stored.h).toHaveLength(64);
    expect(stored.h).not.toContain(lastCode());
    expect(await redis.ttl("otp:signup:ada@example.com")).toBe(60);
  });

  it("rejects a wrong code and counts down attempts", async () => {
    const { service, lastCode } = setup();
    await service.request("signup", EMAIL, IP);
    const wrong = lastCode() === "000000" ? "111111" : "000000";
    expect(await service.verify("signup", EMAIL, wrong)).toEqual({ ok: false, error: "INVALID", attemptsLeft: 4 });
    expect(await service.verify("signup", EMAIL, lastCode())).toEqual({ ok: true });
  });

  it("burns the code after 5 wrong attempts, even if the 6th is right", async () => {
    const { service, lastCode } = setup();
    await service.request("signup", EMAIL, IP);
    const wrong = lastCode() === "000000" ? "111111" : "000000";
    for (let i = 0; i < 4; i++) await service.verify("signup", EMAIL, wrong);
    expect(await service.verify("signup", EMAIL, wrong)).toEqual({ ok: false, error: "TOO_MANY_ATTEMPTS" });
    expect(await service.verify("signup", EMAIL, lastCode())).toEqual({ ok: false, error: "EXPIRED" });
  });

  it("expires codes after the TTL", async () => {
    const { service, redis, lastCode } = setup();
    await service.request("signup", EMAIL, IP);
    await redis.del("otp:signup:ada@example.com"); // what Redis does when the 60s TTL passes
    expect(await service.verify("signup", EMAIL, lastCode())).toEqual({ ok: false, error: "EXPIRED" });
  });

  it("enforces the resend cooldown without using up the hourly quota", async () => {
    const { service, redis } = setup();
    await service.request("signup", EMAIL, IP);
    const again = await service.request("signup", EMAIL, IP);
    expect(again).toMatchObject({ ok: false, error: "COOLDOWN" });
    expect(await redis.get("otp:count:ada@example.com")).toBe("1");
  });

  it("only the latest code works after a resend", async () => {
    const { service, redis, sent } = setup();
    await service.request("signup", EMAIL, IP);
    await redis.del("otp:signup:cooldown:ada@example.com"); // cooldown elapsed
    await service.request("signup", EMAIL, IP);
    const [first, second] = sent.map((s) => s.code);
    if (first !== second) {
      expect(await service.verify("signup", EMAIL, first)).toMatchObject({ ok: false, error: "INVALID" });
    }
    expect(await service.verify("signup", EMAIL, second)).toEqual({ ok: true });
  });

  it("limits codes per email per hour", async () => {
    const { service, redis } = setup({ maxPerEmailPerHour: 2 });
    for (let i = 0; i < 2; i++) {
      expect((await service.request("signup", EMAIL, IP)).ok).toBe(true);
      await redis.del("otp:signup:cooldown:ada@example.com");
    }
    expect(await service.request("signup", EMAIL, IP)).toMatchObject({ ok: false, error: "RATE_LIMITED" });
  });

  it("limits codes per IP per hour across different emails", async () => {
    const { service } = setup({ maxPerIpPerHour: 2 });
    expect((await service.request("signup", "a@x.com", IP)).ok).toBe(true);
    expect((await service.request("signup", "b@x.com", IP)).ok).toBe(true);
    expect(await service.request("signup", "c@x.com", IP)).toMatchObject({ ok: false, error: "RATE_LIMITED" });
  });

  it("a code for one email can't be used for another", async () => {
    const { service, lastCode } = setup();
    await service.request("signup", "a@x.com", IP);
    const code = lastCode();
    await service.request("signup", "b@x.com", IP);
    if (code !== lastCode()) {
      expect(await service.verify("signup", "b@x.com", code)).toMatchObject({ ok: false, error: "INVALID" });
    }
  });

  it("lets the user retry immediately if the email fails to send", async () => {
    const sendCode = vi.fn().mockRejectedValueOnce(new Error("Resend down")).mockResolvedValue(undefined);
    const { service } = setup({ sendCode });
    await expect(service.request("signup", EMAIL, IP)).rejects.toThrow("Resend down");
    expect((await service.request("signup", EMAIL, IP)).ok).toBe(true);
  });

  it("never accepts a code for a different purpose", async () => {
    const { service, lastCode } = setup();
    await service.request("signup", EMAIL, IP);
    const code = lastCode();
    expect(await service.verify("reset", EMAIL, code)).toEqual({ ok: false, error: "EXPIRED" });
    expect(await service.verify("signup", EMAIL, code)).toEqual({ ok: true });
  });

  it("stores only a hash, never the code", async () => {
    const { service, redis, lastCode } = setup();
    await service.request("reset", EMAIL, IP);
    const dump = JSON.stringify(await redis.hgetall("otp:reset:ada@example.com"));
    expect(dump).not.toContain(lastCode());
  });
});
