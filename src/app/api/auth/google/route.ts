import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/server/env";
import { allowedAppRedirect, GOOGLE_STATE_COOKIE, GoogleError, startGoogle } from "@/server/auth/google";
import { safeNext } from "@/server/auth/routes";

/**
 * Start "Continue with Google".
 * Web: /api/auth/google?next=/somewhere
 * App: /api/auth/google?app=<xera://… redirect>&challenge=<S256 PKCE challenge>
 */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const appRedirect = allowedAppRedirect(q.get("app"));
  const challenge = q.get("challenge");
  if (q.get("app") && (!appRedirect || !challenge || !/^[A-Za-z0-9_-]{43}$/.test(challenge))) {
    return NextResponse.json({ error: "Invalid app sign-in request." }, { status: 400 });
  }
  try {
    const { url, state } = await startGoogle({
      next: safeNext(q.get("next")),
      app: appRedirect && challenge ? { redirect: appRedirect, challenge } : null,
    });
    const res = NextResponse.redirect(url);
    res.cookies.set(GOOGLE_STATE_COOKIE, state, {
      httpOnly: true, secure: env().NODE_ENV === "production", sameSite: "lax", path: "/api/auth/google", maxAge: 600,
    });
    return res;
  } catch (e) {
    const code = e instanceof GoogleError ? e.code : "INVALID";
    if (!(e instanceof GoogleError)) console.error("[auth] google start failed", e);
    if (appRedirect) return NextResponse.redirect(`${appRedirect}${appRedirect.includes("?") ? "&" : "?"}error=${code}`);
    return NextResponse.redirect(new URL(`/login?error=google_${code.toLowerCase()}`, env().APP_URL));
  }
}
