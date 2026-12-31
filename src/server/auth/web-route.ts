import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import type { AuthFailure } from "./routes";
import { sameOrigin } from "./routes";

/** Web auth route: same-origin JSON POST, errors as `{ error, code, ...extra }`. */
export function webRoute(fn: (req: NextRequest, body: unknown) => Promise<Response | AuthFailure>) {
  return async (req: NextRequest) => {
    if (!sameOrigin(req)) return NextResponse.json({ error: "Not allowed.", code: "FORBIDDEN" }, { status: 403 });
    const body = await req.json().catch(() => null);
    try {
      const out = await fn(req, body);
      if (out instanceof Response) return out;
      return NextResponse.json({ error: out.message, code: out.code, ...out.extra }, { status: out.status, headers: out.headers });
    } catch (err) {
      console.error(`[auth] ${req.nextUrl.pathname} failed`, err);
      return NextResponse.json({ error: "Something went wrong. Please try again.", code: "SERVER" }, { status: 500 });
    }
  };
}

export const done = (data: Record<string, unknown> = {}) =>
  NextResponse.json({ ok: true, ...data }, { headers: { "Cache-Control": "no-store" } });

export const landing = (role: string | null) => (role ? "/dashboard" : "/onboarding");
