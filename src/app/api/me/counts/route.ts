import { NextResponse } from "next/server";
import { getCurrentUser } from "@/server/auth/dal";
import { pendingRequestCount } from "@/server/bookings";
import { unreadCount } from "@/server/messages";
import { unreadNotificationCount } from "@/server/notifications";

/** Sidebar badges: unread notifications and messages, booking requests awaiting a reply. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user?.role) return NextResponse.json({ notifications: 0, messages: 0, bookings: 0 });
  const pro = user.role === "ARTISAN" || user.role === "CONTRACTOR";
  const [notifications, messages, bookings] = await Promise.all([
    unreadNotificationCount(user.id),
    unreadCount(user.id),
    pro ? pendingRequestCount(user.id) : Promise.resolve(0),
  ]);
  return NextResponse.json({ notifications, messages, bookings }, { headers: { "Cache-Control": "no-store" } });
}
