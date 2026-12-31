import "server-only";
import { env } from "../env";
import { redis } from "../redis";
import { sendOtpEmail } from "../email/send-otp";
import { createOtpService, type OtpService } from "./otp-service";

let service: OtpService | undefined;

export function otp(): OtpService {
  service ??= createOtpService({
    redis: redis(),
    secret: env().OTP_SECRET,
    ttlSeconds: env().OTP_TTL_SECONDS,
    sendCode: sendOtpEmail,
  });
  return service;
}
