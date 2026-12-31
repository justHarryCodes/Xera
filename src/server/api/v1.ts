import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import type { ApiErr } from "@/lib/api/v1-types";
import { parseLocation, type SearchLocation } from "@/lib/search-params";
import { getCurrentUser, type CurrentUser } from "../auth/dal";
import { env } from "../env";
import { publicUrl } from "../storage/r2";

/**
 * Tiny toolkit for /api/v1 route handlers (the mobile app's API).
 * Responses: `{ data }` or `{ error: { code, message } }`. Auth: Bearer token (or the web cookie).
 * CORS is open (*) because auth never rides on cookies cross-origin; it lets the Expo web build call the API.
 */

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public extra: Record<string, unknown> = {}) {
    super(message);
  }
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
  "Access-Control-Max-Age": "86400",
};

export const ok = <T>(data: T, init: ResponseInit = {}) =>
  NextResponse.json({ data }, { ...init, headers: { ...CORS, "Cache-Control": "no-store", ...init.headers } });

export const fail = (status: number, code: string, message: string, extra: Record<string, unknown> = {}, headers: HeadersInit = {}) =>
  NextResponse.json({ error: { code, message, ...extra } } satisfies ApiErr, { status, headers: { ...CORS, ...headers } });

/** CORS preflight: export as `OPTIONS` from each route. */
export const preflight = () => new NextResponse(null, { status: 204, headers: CORS });

type Ctx<P> = { params: Promise<P> };

/** Wrap a handler: turns ApiError into JSON errors and anything else into a logged 500. */
export function handler<P = Record<string, string>>(fn: (req: NextRequest, ctx: Ctx<P>) => Promise<Response>) {
  return async (req: NextRequest, ctx: Ctx<P>) => {
    try {
      if (crossSiteCookieWrite(req)) throw new ApiError(403, "FORBIDDEN", "This request isn't allowed from another site.");
      return await fn(req, ctx);
    } catch (e) {
      if (e instanceof ApiError) return fail(e.status, e.code, e.message, e.extra);
      console.error(`[api] ${req.method} ${req.nextUrl.pathname}`, e);
      return fail(500, "INTERNAL", "Something went wrong. Please try again.");
    }
  };
}

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * CSRF backstop. The app signs requests with a Bearer token, which other sites can't read. The web
 * cookie is SameSite=Lax, so browsers already keep it off cross-site POSTs; on top of that, a write
 * that relies on the cookie must come from our own pages (same Origin).
 */
function crossSiteCookieWrite(req: NextRequest) {
  if (SAFE_METHODS.has(req.method) || req.headers.get("authorization")) return false;
  if (!req.cookies.has("sid")) return false;
  const origin = req.headers.get("origin");
  if (!origin) return req.headers.get("sec-fetch-site") === "cross-site";
  return origin !== req.nextUrl.origin && origin !== new URL(env().APP_URL).origin;
}

/** The signed-in member; 401 when signed out, 403 until they've picked a role. */
export async function requireMember(): Promise<CurrentUser & { role: NonNullable<CurrentUser["role"]> }> {
  const user = await getCurrentUser();
  if (!user) throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.");
  if (!user.role) throw new ApiError(403, "ONBOARDING_REQUIRED", "Finish setting up your account first.");
  return user as CurrentUser & { role: NonNullable<CurrentUser["role"]> };
}

/** Query string as the plain object our existing search parsers expect. */
export const queryObject = (req: NextRequest) => Object.fromEntries(req.nextUrl.searchParams.entries());
export const areaOf = (req: NextRequest): SearchLocation => parseLocation(queryObject(req));

export async function jsonBody(req: NextRequest): Promise<unknown> {
  // Only real JSON: a plain HTML form can't send this content type to another site's API.
  if (!req.headers.get("content-type")?.toLowerCase().startsWith("application/json")) throw new ApiError(415, "BAD_JSON", "Send a JSON body.");
  const body = await req.json().catch(() => undefined);
  if (body === undefined) throw new ApiError(400, "BAD_JSON", "Send a JSON body.");
  return body;
}

/** R2 object key → public URL (null stays null). */
export const url = (key: string | null | undefined) => (key ? publicUrl(key) : null);

export const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);
