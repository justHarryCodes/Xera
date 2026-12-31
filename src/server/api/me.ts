import "server-only";
import type { Me } from "@/lib/api/v1-types";
import { pendingRequestCount } from "../bookings";
import { prisma } from "../db/prisma";
import { unreadCount } from "../messages";
import { unreadNotificationCount } from "../notifications";

/** The signed-in user with badge counts, as the app shows them. */
export async function meFor(userId: string): Promise<Me> {
  const user = await prisma().user.findUniqueOrThrow({ where: { id: userId }, select: { id: true, email: true, fullName: true, role: true } });
  const [messages, notifications, bookings] = user.role
    ? await Promise.all([unreadCount(userId), unreadNotificationCount(userId), pendingRequestCount(userId)])
    : [0, 0, 0];
  return { ...user, counts: { messages, notifications, bookings } };
}
