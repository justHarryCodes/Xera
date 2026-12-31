import { NextResponse } from "next/server";
import { getCurrentUser } from "@/server/auth/dal";
import { unreadCount } from "@/server/messages";

/** Header badge: total unread messages. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ unread: 0 });
  return NextResponse.json({ unread: await unreadCount(user.id) }, { headers: { "Cache-Control": "no-store" } });
}
