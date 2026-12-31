import "server-only";
import { getCurrentUser } from "@/server/auth/dal";
import { pendingRequestCount } from "@/server/bookings";
import { prisma } from "@/server/db/prisma";
import { getAllCategories, getAllTrades, getStates, withDescendants } from "@/server/lookups";
import { unreadCount } from "@/server/messages";
import { unreadNotificationCount } from "@/server/notifications";
import { artisanCountsByTrade, productCountsByCategory } from "@/server/search/featured";
import { SidebarNav, type SidebarLink } from "./sidebar-nav";
import { shortName } from "./trade-page";

const MATERIAL_SHORT: Record<string, string> = {
  "Iron Rods & Reinforcement": "Iron rods",
  "Long-span Aluminium": "Long-span",
  "Roofing Accessories": "Roof accessories",
};

/** Second-level nodes of a tree with their (descendant-inclusive) counts, busiest first. */
function ranked(all: { id: number; name: string; parentId: number | null }[], counts: Record<number, number>) {
  const top = new Set(all.filter((n) => n.parentId == null).map((n) => n.id));
  return all
    .filter((n) => n.parentId != null && top.has(n.parentId))
    .map((n) => ({ id: n.id, name: n.name, count: withDescendants(all, n.id).reduce((s, x) => s + (counts[x] ?? 0), 0) }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** Desktop sidebar (lg and up). Reads the session: render inside <Suspense>. */
export async function Sidebar() {
  const [user, states, trades, categories, tradeCounts, productCounts] = await Promise.all([
    getCurrentUser(),
    getStates(),
    getAllTrades(),
    getAllCategories(),
    artisanCountsByTrade(),
    productCountsByCategory(),
  ]);

  const skills: SidebarLink[] = ranked(trades, tradeCounts).map((t) => ({
    href: `/artisans?trade=${t.id}`, key: `trade:${t.id}`, label: shortName(t.name), icon: t.name, count: t.count,
  }));
  const materials: SidebarLink[] = ranked(categories, productCounts).map((c) => ({
    href: `/search?category=${c.id}`, key: `category:${c.id}`, label: MATERIAL_SHORT[c.name] ?? c.name, icon: c.name, count: c.count,
  }));

  let account: React.ComponentProps<typeof SidebarNav>["account"] = null;
  if (user) {
    const pro = user.role === "ARTISAN" || user.role === "CONTRACTOR";
    const [notifications, messages, bookings, vendor] = user.role
      ? await Promise.all([
          unreadNotificationCount(user.id),
          unreadCount(user.id),
          pro ? pendingRequestCount(user.id) : Promise.resolve(0),
          user.role === "VENDOR" ? prisma().vendorProfile.findUnique({ where: { userId: user.id }, select: { id: true } }) : null,
        ])
      : [0, 0, 0, null];
    account = {
      name: user.fullName?.split(" ")[0] ?? null,
      role: user.role ?? null,
      vendorId: vendor?.id ?? null,
      counts: { notifications, messages, bookings },
    };
  }

  return <SidebarNav account={account} states={states} skills={skills} materials={materials} />;
}

export function SidebarFallback() {
  return (
    <div className="space-y-2 p-3" aria-hidden>
      <div className="h-16 animate-pulse rounded-xl bg-sand" />
      {Array.from({ length: 8 }, (_, i) => <div key={i} className="h-8 animate-pulse rounded-lg bg-sand" />)}
    </div>
  );
}
