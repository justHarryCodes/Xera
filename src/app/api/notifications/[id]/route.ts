import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/server/auth/dal";
import { markNotificationRead } from "@/server/notifications";

/** Open a notification: mark it read, then go where it points. Only ever redirects within the site. */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/notifications/[id]">) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.redirect(new URL("/login", req.url));
  const { id } = await ctx.params;
  const href = await markNotificationRead(user.id, id);
  const safe = href && href.startsWith("/") && !href.startsWith("//") ? href : "/notifications";
  return NextResponse.redirect(new URL(safe, req.url));
}
