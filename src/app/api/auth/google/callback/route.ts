import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/server/env";
import { finishGoogle, GOOGLE_STATE_COOKIE, GoogleError, issueHandoff } from "@/server/auth/google";
import { createSession } from "@/server/auth/session";

const withParam = (base: string, key: string, value: string) => `${base}${base.includes("?") ? "&" : "?"}${key}=${encodeURIComponent(value)}`;

/** Google sends the user back here. */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const loginError = (code: string) => NextResponse.redirect(new URL(`/login?error=google_${code.toLowerCase()}`, env().APP_URL));
  let app: string | null = null;
  try {
    const out = await finishGoogle({
      state: q.get("state"), code: q.get("code"), error: q.get("error"),
      cookieState: req.cookies.get(GOOGLE_STATE_COOKIE)?.value ?? null,
    });
    app = out.s.app?.redirect ?? null;
    if ("error" in out && out.error) throw out.error;
    const user = out.user!;
    let res: NextResponse;
    if (out.s.app) {
      res = NextResponse.redirect(withParam(out.s.app.redirect, "code", await issueHandoff(user.id, out.s.app.challenge)));
    } else {
      await createSession(user.id);
      res = NextResponse.redirect(new URL(user.role ? (out.s.next ?? "/dashboard") : "/onboarding", env().APP_URL));
    }
    res.cookies.delete({ name: GOOGLE_STATE_COOKIE, path: "/api/auth/google" });
    return res;
  } catch (e) {
    const code = e instanceof GoogleError ? e.code : "INVALID";
    if (!(e instanceof GoogleError)) console.error("[auth] google callback failed", e);
    return app ? NextResponse.redirect(withParam(app, "error", code)) : loginError(code);
  }
}
