import "server-only";
import { getCurrentUser } from "@/server/auth/dal";
import { unreadCount } from "@/server/messages";
import { unreadNotificationCount } from "@/server/notifications";
import { TabBar } from "./site-nav";

/** Reads the session to pick the tabs: render inside <Suspense fallback={<MobileTabBarFallback />}>. */
export async function MobileTabBar() {
  const user = await getCurrentUser();
  if (!user) return <TabBar state={{ kind: "guest" }} />;
  if (!user.role) return <TabBar state={{ kind: "onboarding" }} />;
  const [messages, notifications] = await Promise.all([unreadCount(user.id), unreadNotificationCount(user.id)]);
  return <TabBar state={{ kind: "member", counts: { messages, notifications, bookings: 0 } }} />;
}
