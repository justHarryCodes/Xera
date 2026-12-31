import "server-only";
import { prisma } from "../db/prisma";
import { env } from "../env";
import { redis } from "../redis";
import { sendAccountExistsEmail } from "../email/send-otp";
import { createAccountService, type AccountService } from "./account-service";
import { otp } from "./otp";
import { hashPassword, verifyPassword } from "./password";
import { destroyAllSessions } from "./session";

let service: AccountService | undefined;

export function accounts(): AccountService {
  service ??= createAccountService({
    redis: redis(),
    otp: otp(),
    ttlSeconds: env().OTP_TTL_SECONDS,
    hashPassword,
    verifyPassword,
    sendAccountExists: sendAccountExistsEmail,
    signOutEverywhere: destroyAllSessions,
    users: {
      findByEmail: (email) =>
        prisma().user.findUnique({
          where: { email },
          select: { id: true, role: true, status: true, emailVerifiedAt: true, passwordHash: true },
        }),
      create: (email, passwordHash) => {
        const now = new Date();
        return prisma().user.create({
          data: { email, passwordHash, passwordChangedAt: now, emailVerifiedAt: now },
          select: { id: true, role: true },
        });
      },
      setPassword: async (id, passwordHash) => {
        const now = new Date();
        // Owning the code proves the email, so this also verifies it (e.g. a Google-only account adding a password).
        const u = await prisma().user.findUniqueOrThrow({ where: { id }, select: { emailVerifiedAt: true } });
        await prisma().user.update({ where: { id }, data: { passwordHash, passwordChangedAt: now, emailVerifiedAt: u.emailVerifiedAt ?? now } });
      },
      touchLogin: async (id) => {
        await prisma().user.update({ where: { id }, data: { lastLoginAt: new Date() } });
      },
    },
  });
  return service;
}

/** Messages shown to people, by error code. Deliberately vague where detail would help an attacker. */
export const AUTH_MESSAGES: Record<string, string> = {
  COOLDOWN: "We just sent a code. Wait a moment before asking for another.",
  RATE_LIMITED: "Too many codes requested. Try again later.",
  EXPIRED: "This code has expired. Ask for a new one.",
  INVALID: "That code is incorrect.",
  TOO_MANY_ATTEMPTS: "Too many wrong tries. Ask for a new code.",
  ACCOUNT_EXISTS: "You already have an account. Sign in instead.",
  INVALID_CREDENTIALS: "Email or password is incorrect.",
  LOCKED: "Too many tries. Wait a few minutes, or reset your password.",
  SUSPENDED: "This account has been suspended.",
};
