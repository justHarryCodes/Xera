import { NextResponse } from "next/server";
import { getCurrentUser } from "@/server/auth/dal";
import { unreadNotificationCount } from "@/server/notifications";

/** Header bell badge. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ unread: 0 });
  return NextResponse.json({ unread: await unreadNotificationCount(user.id) }, { headers: { "Cache-Control": "no-store" } });
}
