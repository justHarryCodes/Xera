import type { NotificationItem } from "@/lib/api/v1-types";
import { handler, iso, ok, preflight, requireMember } from "@/server/api/v1";
import { listNotifications } from "@/server/notifications";

export const OPTIONS = preflight;

/** Latest 60 notifications, newest first. */
export const GET = handler(async () => {
  const user = await requireMember();
  const rows = await listNotifications(user.id);
  return ok<NotificationItem[]>(rows.map((n) => ({ ...n, readAt: iso(n.readAt), createdAt: n.createdAt.toISOString() })));
});
