import "server-only";
import Link from "next/link";
import { getCurrentUser } from "@/server/auth/dal";
import { unreadCount } from "@/server/messages";
import { unreadNotificationCount } from "@/server/notifications";
import { BadgeLink } from "./badge-link";
import { Avatar } from "./ui";

/** Header account area. Reads the session: render inside <Suspense fallback={<AccountButtonFallback />}>. */
export async function AccountButton() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <div className="flex items-center gap-1">
        <Link href="/login" className="btn-ghost hidden h-11 px-4 text-[15px] whitespace-nowrap sm:inline-flex">Sign in</Link>
        <Link href="/login" className="btn-dark h-10 px-4 text-sm whitespace-nowrap sm:h-11 sm:px-5 sm:text-[15px]">
          <span className="sm:hidden">Sign in</span>
          <span className="hidden sm:inline">Join free</span>
        </Link>
      </div>
    );
  }
  const name = user.fullName ?? user.email;
  const [unread, alerts] = user.role ? await Promise.all([unreadCount(user.id), unreadNotificationCount(user.id)]) : [0, 0];
  return (
    <div className="flex items-center gap-2">
      {/* The bell shows everywhere (Alerts isn't in the phone tab bar); Messages has its own tab on phones. */}
      {user.role && (
        <div className="flex items-center gap-2">
          <BadgeLink kind="notifications" initial={alerts} />
          <span className="hidden lg:contents"><BadgeLink kind="messages" initial={unread} /></span>
        </div>
      )}
      {/* Profile, always top right: just the avatar on phones and tablets, a labelled pill on desktop. */}
      <Link
        href={user.role ? "/dashboard" : "/onboarding"}
        aria-label={user.role ? "Your profile and dashboard" : "Finish setting up your account"}
        className="flex items-center gap-2 rounded-full border border-line bg-white p-0.5 text-[15px] font-medium shadow-sm transition hover:border-stone-300 lg:py-1 lg:pr-1 lg:pl-4"
      >
        <span className="hidden max-w-[10rem] truncate lg:inline">{user.role ? "Dashboard" : "Finish setup"}</span>
        <Avatar name={name} size="sm" />
      </Link>
    </div>
  );
}

export function AccountButtonFallback() {
  return <div className="h-11 w-28 animate-pulse rounded-full bg-sand-deep" aria-hidden />;
}
