"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BriefcaseBusiness, Compass, House, LayoutDashboard, LogIn, MessageSquare, UserRound, type LucideIcon } from "lucide-react";
import { cx } from "./ui";
import { useCounts, type Counts } from "./use-counts";

type Tab = { href: string; label: string; icon: LucideIcon; match: (p: string) => boolean; badge?: number };

const DISCOVER = /^\/(discover|artisans|contractors|search|products|vendors)(\/|$)/;
const DASHBOARD = /^\/(dashboard|onboarding|vendor|bookings|book|reviews|saved|notifications)(\/|$)/;

function tabsFor(state: TabState, counts: Counts | null): Tab[] {
  const home: Tab = { href: "/", label: "Home", icon: House, match: (p) => p === "/" };
  const discover: Tab = { href: "/discover", label: "Discover", icon: Compass, match: (p) => DISCOVER.test(p) };
  // Jobs is open to everyone; Alerts stays reachable from the bell in the header.
  const jobs: Tab = { href: "/jobs", label: "Jobs", icon: BriefcaseBusiness, match: (p) => /^\/jobs(\/|$)/.test(p) };
  if (state.kind === "member") {
    return [
      home,
      discover,
      jobs,
      { href: "/messages", label: "Messages", icon: MessageSquare, match: (p) => /^\/messages(\/|$)/.test(p), badge: counts?.messages },
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, match: (p) => DASHBOARD.test(p) },
    ];
  }
  if (state.kind === "onboarding") {
    return [home, discover, jobs, { href: "/onboarding", label: "Finish setup", icon: UserRound, match: (p) => /^\/onboarding/.test(p) }];
  }
  return [home, discover, jobs, { href: "/login", label: "Sign in", icon: LogIn, match: (p) => /^\/(login|onboarding)/.test(p) }];
}

export type TabState = { kind: "guest" } | { kind: "onboarding" } | { kind: "member"; counts: Counts };

/** App-style bottom tab bar on phones and tablets (the sidebar takes over on desktop). */
export function TabBar({ state }: { state: TabState }) {
  const pathname = usePathname() ?? "/";
  const counts = useCounts(state.kind === "member" ? state.counts : null);
  return <TabBarView tabs={tabsFor(state, counts)} pathname={pathname} />;
}

/** Pure view: no URL or session reads, so it can also be the Suspense fallback. */
function TabBarView({ tabs, pathname }: { tabs: Tab[]; pathname: string | null }) {
  return (
    <nav aria-label="Main" className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white lg:hidden">
      <ul className="mx-auto grid max-w-md" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
        {tabs.map((t) => {
          const active = pathname != null && t.match(pathname);
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={active ? "page" : undefined}
                aria-label={t.badge ? `${t.label}, ${t.badge} unread` : undefined}
                className={cx("flex flex-col items-center gap-1 pt-3 pb-2.5 text-xs font-semibold transition", active ? "text-brand-600" : "text-stone-500")}
              >
                <span className={cx("relative flex h-9 w-14 items-center justify-center rounded-full transition", active && "bg-brand-50")}>
                  <t.icon className="h-6 w-6" strokeWidth={active ? 2.3 : 1.8} />
                  {t.badge ? (
                    <span className="absolute top-0 right-2 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white ring-2 ring-white">
                      {t.badge > 99 ? "99+" : t.badge}
                    </span>
                  ) : null}
                </span>
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** While the session loads: the guest tabs (swapped for member tabs once it resolves). */
export function MobileTabBarFallback() {
  return <TabBarView tabs={tabsFor({ kind: "guest" }, null)} pathname={null} />;
}
