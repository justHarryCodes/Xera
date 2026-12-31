import { NextResponse, type NextRequest } from "next/server";

/**
 * Optimistic check only: no session cookie → send to /login.
 * The real check (Redis + DB) happens in the Data Access Layer (src/server/auth/dal.ts).
 */
export function proxy(req: NextRequest) {
  if (!req.cookies.has("sid")) {
    const url = new URL("/login", req.url);
    url.searchParams.set("next", req.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/onboarding/:path*", "/vendor/:path*"],
};
