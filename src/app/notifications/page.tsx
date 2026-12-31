import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Bell, BriefcaseBusiness, CalendarCheck, MapPin, MessageSquare, Settings, Star, TrendingDown, type LucideIcon, FileText } from "lucide-react";
import type { NotificationKind } from "@/generated/prisma/enums";
import { EmptyState, cx } from "@/components/ui";
import { shortTime } from "@/lib/format";
import { requireOnboardedUser } from "@/server/auth/dal";
import { listNotifications } from "@/server/notifications";
import { markAllReadAction } from "./actions";

export const metadata: Metadata = { title: "Notifications" };

const ICON: Record<NotificationKind, LucideIcon> = {
  MESSAGE: MessageSquare,
  BOOKING: CalendarCheck,
  REVIEW: Star,
  OPPORTUNITY: BriefcaseBusiness,
  QUOTE: FileText,
  PRICE_DROP: TrendingDown,
  CHEAPER_NEARBY: MapPin,
};

export default function NotificationsPage() {
  return (
    <div className="container-page max-w-3xl py-6 sm:py-10">
      <Suspense fallback={<div className="h-72 animate-pulse border border-line bg-white" />}>
        <Notifications />
      </Suspense>
    </div>
  );
}

async function Notifications() {
  const user = await requireOnboardedUser();
  const rows = await listNotifications(user.id);
  const unread = rows.some((r) => !r.readAt);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-display text-xl font-bold sm:text-2xl">Notifications</h1>
        <div className="flex items-center gap-1">
          {unread && (
            <form action={markAllReadAction}>
              <button className="btn-ghost btn-sm">Mark all read</button>
            </form>
          )}
          <Link href="/notifications/settings" className="btn-ghost btn-sm" aria-label="Notification settings">
            <Settings className="h-4 w-4" /> <span className="hidden sm:inline">Settings</span>
          </Link>
        </div>
      </div>
      {rows.length === 0 ? (
        <div className="mt-5">
          <EmptyState icon={<Bell className="h-6 w-6" />} title="You're all caught up">
            {user.role === "ARTISAN" || user.role === "CONTRACTOR"
              ? "Booking requests, new jobs near you, messages and reviews show up here."
              : user.role === "VENDOR"
                ? "Messages from buyers and new reviews show up here."
                : "Booking updates, messages and price drops on materials you watch show up here."}
          </EmptyState>
        </div>
      ) : (
        <ul className="mt-5 divide-y divide-line border border-line bg-white">
          {rows.map((n) => {
            const Icon = ICON[n.kind];
            return (
              <li key={n.id}>
                <a href={`/api/notifications/${n.id}`} className={cx("flex gap-3 px-4 py-3.5 transition hover:bg-sand/60", !n.readAt && "bg-brand-50/40")}>
                  <span className={cx("flex h-9 w-9 shrink-0 items-center justify-center rounded-full", n.readAt ? "bg-sand text-stone-500" : "bg-brand-600 text-white")}>
                    <Icon className="h-[18px] w-[18px]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-start justify-between gap-3">
                      <span className={cx("text-sm", n.readAt ? "font-medium" : "font-semibold")}>{n.title}</span>
                      <span className="shrink-0 text-[11px] text-stone-400">{shortTime(n.createdAt)}</span>
                    </span>
                    {n.body && <span className="mt-0.5 line-clamp-2 block text-[13px] text-stone-600">{n.body}</span>}
                  </span>
                  {!n.readAt && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-600" aria-label="Unread" />}
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
