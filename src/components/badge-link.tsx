"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, MessageSquare } from "lucide-react";

const KINDS = {
  messages: { href: "/messages", api: "/api/messages/unread", label: "Messages", Icon: MessageSquare },
  notifications: { href: "/notifications", api: "/api/notifications/unread", label: "Notifications", Icon: Bell },
} as const;

/** Header icon (messages or notifications) with an unread badge, refreshed every 30 s and on navigation. */
export function BadgeLink({ kind, initial }: { kind: keyof typeof KINDS; initial: number }) {
  const { href, api, label, Icon } = KINDS[kind];
  const [unread, setUnread] = useState(initial);
  const pathname = usePathname();

  useEffect(() => {
    let alive = true;
    const load = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch(api, { cache: "no-store" });
        if (res.ok && alive) setUnread((await res.json()).unread);
      } catch {
        /* keep the last count */
      }
    };
    void load();
    const t = setInterval(load, 30_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [pathname, api]);

  return (
    <Link
      href={href}
      aria-label={unread ? `${label}, ${unread} unread` : label}
      className="relative flex h-10 w-10 items-center justify-center rounded-full border border-line bg-white shadow-sm transition hover:border-stone-300 sm:h-11 sm:w-11"
    >
      <Icon className="h-5 w-5" />
      {unread > 0 && (
        <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-600 px-1 text-[11px] font-bold text-white ring-2 ring-white">
          {unread > 99 ? "99+" : unread}
        </span>
      )}
    </Link>
  );
}
