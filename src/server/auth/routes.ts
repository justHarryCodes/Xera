import "server-only";
import type { z } from "zod";
import { AUTH_MESSAGES } from "./accounts";
import type { StartResult } from "./account-service";

/**
 * Shared bits of the auth endpoints (web cookie routes and mobile token routes).
 * Errors are `{ status, code, message, extra }`; each route family shapes them its own way.
 */

export type AuthFailure = { status: number; code: string; message: string; extra?: Record<string, unknown>; headers?: HeadersInit };

export function invalid(err: z.ZodError): AuthFailure {
  const issue = err.issues[0];
  return { status: 400, code: "INVALID", message: issue?.message ?? "Check the form.", extra: { field: issue?.path.join(".") } };
}

export function startFailure(r: Extract<StartResult, { ok: false }>): AuthFailure {
  const message = r.error === "COOLDOWN" ? `Please wait ${r.retryAfterSeconds}s before asking for another code.` : AUTH_MESSAGES[r.error];
  return { status: 429, code: r.error, message, extra: { retryAfterSeconds: r.retryAfterSeconds }, headers: { "Retry-After": String(r.retryAfterSeconds) } };
}

const STATUS: Record<string, number> = { LOCKED: 429, SUSPENDED: 403, ACCOUNT_EXISTS: 409, INVALID_CREDENTIALS: 401 };

export function resultFailure(r: { error: string; attemptsLeft?: number; retryAfterSeconds?: number }): AuthFailure {
  const extra: Record<string, unknown> = {};
  if (r.attemptsLeft != null) extra.attemptsLeft = r.attemptsLeft;
  if (r.retryAfterSeconds != null) extra.retryAfterSeconds = r.retryAfterSeconds;
  return { status: STATUS[r.error] ?? 400, code: r.error, message: AUTH_MESSAGES[r.error] ?? "Something went wrong.", extra };
}

/** Web routes only: refuse cross-site POSTs (the cookie is SameSite=Lax, this closes the rest). */
export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return req.headers.get("sec-fetch-site") !== "cross-site";
  try {
    return new URL(origin).host === req.headers.get("host");
  } catch {
    return false;
  }
}

/** Safe in-app path to go to after sign-in (never another site). */
export { safeNext } from "@/lib/safe-next";
