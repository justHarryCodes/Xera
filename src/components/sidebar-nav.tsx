"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  ArrowRight, Bell, Compass, Scale, BellRing, Building2, BriefcaseBusiness, CalendarCheck, ChevronDown, Hammer, House, LayoutDashboard,
  LogIn, MapPin, MessageSquare, Package, PackagePlus, Star, Store, type LucideIcon, Flag } from "lucide-react";
import { CategoryIcon } from "./category-icons";
import { LOCATION_EVENT, OPEN_FIND_EVENT, locationLabel, readSavedLocation, type StateOption } from "./location-picker";
import { cx } from "./ui";
import { useCompare } from "./compare-store";
import { useCounts, type Counts } from "./use-counts";

export type SidebarLink = { href: string; key: string; label: string; icon: string; count: number };
type Role = "CLIENT" | "CONTRACTOR" | "ARTISAN" | "VENDOR" | "ADMIN";

type Props = {
  account: { name: string | null; role: Role | null; vendorId: string | null; counts: Counts } | null;
  states: StateOption[];
  skills: SidebarLink[];
  materials: SidebarLink[];
};

/* ── Saved area, kept in sync with the Find menu and search pages ── */
const subscribe = (cb: () => void) => {
  window.addEventListener(LOCATION_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(LOCATION_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
};
const savedSnapshot = () => JSON.stringify(readSavedLocation());

function useAreaLabel(states: StateOption[]) {
  const raw = useSyncExternalStore(subscribe, savedSnapshot, () => "null");
  const loc = JSON.parse(raw);
  return loc ? locationLabel(states, loc) : null;
}

function Item({ href, icon: Icon, label, active, badge, hint }: {
  href: string; icon: LucideIcon; label: string; active: boolean; badge?: number; hint?: string;
}) {
  return (
    <li>
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={cx(
          "group flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13.5px] transition",
          active ? "bg-brand-50 font-semibold text-brand-800" : "text-stone-700 hover:bg-sand hover:text-ink",
        )}
      >
        <Icon className={cx("h-[18px] w-[18px] shrink-0", active ? "text-brand-600" : "text-stone-400 group-hover:text-stone-600")} />
        <span className="min-w-0 flex-1 truncate">{label}</span>
        {badge ? (
          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-600 px-1.5 text-[10.5px] font-bold text-white">
            {badge > 99 ? "99+" : badge}
          </span>
        ) : hint ? (
          <span className="text-[11px] text-stone-400">{hint}</span>
        ) : null}
      </Link>
    </li>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-5">
      <p className="px-2.5 text-[10.5px] font-semibold tracking-[0.14em] text-stone-400 uppercase">{title}</p>
      <ul className="mt-1.5 space-y-0.5">{children}</ul>
    </div>
  );
}

/** Popular categories: the busiest few, the rest behind "Show all". */
function CategoryList({ title, links, activeKey, more }: { title: string; links: SidebarLink[]; activeKey: string | null; more: { href: string; label: string } }) {
  const [open, setOpen] = useState(false);
  const activeIndex = links.findIndex((l) => l.key === activeKey);
  const shown = open || activeIndex >= 6 ? links : links.slice(0, 6);
  return (
    <Section title={title}>
      {shown.map((l) => {
        const active = l.key === activeKey;
        return (
          <li key={l.key}>
            <Link
              href={l.href}
              aria-current={active ? "page" : undefined}
              className={cx(
                "group flex h-8 items-center gap-2.5 rounded-lg px-2.5 text-[13px] transition",
                active ? "bg-brand-50 font-semibold text-brand-800" : "text-stone-600 hover:bg-sand hover:text-ink",
              )}
            >
              <span className={cx("flex h-6 w-6 shrink-0 items-center justify-center rounded-full border", active ? "border-brand-500 bg-white" : "border-brand-200 bg-brand-50")}>
                <CategoryIcon name={l.icon} className="h-3.5 w-3.5 text-brand-700" />
              </span>
              <span className="min-w-0 flex-1 truncate">{l.label}</span>
              <span className="text-[11px] text-stone-400">{l.count || "Soon"}</span>
            </Link>
          </li>
        );
      })}
      <li className="flex items-center justify-between px-2.5 pt-1">
        {links.length > 6 && activeIndex < 6 ? (
          <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="inline-flex items-center gap-1 text-xs font-semibold text-stone-500 hover:text-ink">
            {open ? "Show less" : `Show all ${links.length}`}
            <ChevronDown className={cx("h-3.5 w-3.5 transition", open && "rotate-180")} />
          </button>
        ) : <span />}
        <Link href={more.href} className="text-xs font-semibold text-brand-700 hover:underline">{more.label}</Link>
      </li>
    </Section>
  );
}

function Prompt({ role }: { role: Role | null | undefined }) {
  const p =
    role === "CLIENT" || role === "CONTRACTOR"
      ? { title: "Have a job in mind?", text: "Post it once and pros near you will message you.", href: "/jobs/new", cta: "Post a job" }
      : role === "ARTISAN"
        ? { title: "Looking for work?", text: "See jobs posted near you in your trade.", href: "/jobs", cta: "Open jobs" }
        : role === "VENDOR"
          ? { title: "Grow your store", text: "More products in stock means more buyers find you.", href: "/vendor/products/new", cta: "Add a product" }
          : { title: "Work or sell in building?", text: "Join free as an artisan, contractor or vendor.", href: "/login", cta: "Join Xera" };
  return (
    <div className="mt-6 rounded-xl bg-ink p-4 text-white">
      <p className="text-sm font-semibold">{p.title}</p>
      <p className="mt-1 text-xs leading-relaxed text-stone-300">{p.text}</p>
      <Link href={p.href} className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand-300 hover:text-brand-200">
        {p.cta} <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    </div>
  );
}

export function SidebarNav({ account, states, skills, materials }: Props) {
  const pathname = usePathname() ?? "/";
  const params = useSearchParams();
  const area = useAreaLabel(states);
  const counts = useCounts(account?.role ? account.counts : null);
  const role = account?.role;

  const on = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const picked = useCompare();
  const compareCount = picked.products.length + picked.artisans.length;
  const trade = params.get("trade");
  const category = params.get("category");
  // A trade or category page highlights the category, not the section above it.
  const activeKey =
    trade && (pathname === "/artisans" || pathname === "/contractors") ? `trade:${trade}` : category && pathname === "/search" ? `category:${category}` : null;
  const browsing = (href: string) => on(href) && !activeKey;

  return (
    <nav aria-label="Sidebar" className="px-3 pt-4 pb-6">
      <button
        type="button"
        onClick={() => window.dispatchEvent(new Event(OPEN_FIND_EVENT))}
        className="flex w-full items-center gap-3 rounded-xl border border-line bg-white p-3 text-left transition hover:border-brand-300 hover:shadow-sm"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
          <MapPin className="h-[18px] w-[18px]" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[11px] text-stone-500">Your area{area?.includes(", ") ? ` · ${area.split(", ").slice(1).join(", ")}` : ""}</span>
          <span className="block truncate text-sm font-semibold">{area ? area.split(", ")[0] : "Set your location"}</span>
        </span>
        <span className="text-xs font-semibold text-brand-700">{area ? "Change" : "Set"}</span>
      </button>

      <Section title="Browse">
        <Item href="/" icon={House} label="Home" active={pathname === "/"} />
        <Item href="/discover" icon={Compass} label="Discover" active={on("/discover")} />
        <Item href="/compare" icon={Scale} label="Compare" active={on("/compare")} badge={compareCount || undefined} />
        <Item href="/artisans" icon={Hammer} label="Artisans" active={browsing("/artisans")} />
        <Item href="/contractors" icon={Building2} label="Contractors" active={browsing("/contractors")} />
        <Item href="/search" icon={Package} label="Materials" active={browsing("/search") || /^\/(products|vendors)\//.test(pathname)} />
        <Item href="/jobs" icon={BriefcaseBusiness} label="Jobs" active={on("/jobs")} hint="Near you" />
      </Section>

      {account && !role && (
        <Section title="Your account">
          <Item href="/onboarding" icon={LayoutDashboard} label="Finish signing up" active={on("/onboarding")} />
        </Section>
      )}

      {account && role && counts && (
        <Section title={account.name ? `${account.name}'s Xera` : "Your Xera"}>
          <Item href="/dashboard" icon={LayoutDashboard} label="Dashboard" active={on("/dashboard")} />
          <Item href="/notifications" icon={Bell} label="Notifications" active={on("/notifications")} badge={counts.notifications} />
          <Item href="/messages" icon={MessageSquare} label="Messages" active={on("/messages")} badge={counts.messages} />
          {role !== "VENDOR" && <Item href="/bookings" icon={CalendarCheck} label="Bookings" active={on("/bookings") || on("/book")} badge={counts.bookings} />}
          {(role === "CLIENT" || role === "CONTRACTOR") && <Item href="/saved" icon={BellRing} label="Watched prices" active={on("/saved")} />}
          {role !== "CLIENT" && <Item href="/reviews" icon={Star} label="Reviews" active={on("/reviews")} />}
          {role === "VENDOR" && (
            <>
              <Item href="/vendor/products" icon={PackagePlus} label="My products" active={on("/vendor")} />
              {account.vendorId && <Item href={`/vendors/${account.vendorId}`} icon={Store} label="My storefront" active={on(`/vendors/${account.vendorId}`)} />}
            </>
          )}
          {role === "ADMIN" && <Item href="/admin/reports" icon={Flag} label="Reported jobs" active={on("/admin")} />}
        </Section>
      )}

      {!account && (
        <Section title="Your account">
          <Item href="/login" icon={LogIn} label="Sign in or join" active={on("/login")} />
        </Section>
      )}

      <CategoryList title="Popular skills" links={skills} activeKey={activeKey} more={{ href: "/artisans", label: "All artisans" }} />
      <CategoryList title="Popular materials" links={materials} activeKey={activeKey} more={{ href: "/search", label: "All materials" }} />

      <Prompt role={role} />
      <p className="mt-5 px-2.5 text-[11px] leading-relaxed text-stone-400">
        Phone numbers are shared only with signed-in members. © Xera
      </p>
    </nav>
  );
}
