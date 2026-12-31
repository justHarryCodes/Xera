import type { GoogleExchangeBody } from "@/lib/api/v1-types";
import { authRoute, tokenFor } from "@/server/api/auth-route";
import { preflight } from "@/server/api/v1";
import { redeemHandoff } from "@/server/auth/google";

export const OPTIONS = preflight;

/** Swap the one-time code from the Google redirect (plus the app's PKCE verifier) for a token. */
export const POST = authRoute(async (_req, body) => {
  const { code, verifier } = (body ?? {}) as Partial<GoogleExchangeBody>;
  const shape = /^[A-Za-z0-9_-]{43,128}$/;
  if (typeof code !== "string" || typeof verifier !== "string" || !shape.test(code) || !shape.test(verifier)) {
    return { status: 400, code: "INVALID", message: "Sign-in failed. Try again." };
  }
  const userId = await redeemHandoff(code, verifier);
  if (!userId) return { status: 400, code: "EXPIRED", message: "That Google sign-in expired. Try again." };
  return tokenFor(userId);
});
