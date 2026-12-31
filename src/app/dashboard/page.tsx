import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, BellRing, BriefcaseBusiness, CalendarCheck, Clock, ExternalLink, LogOut, MessageSquare, Star } from "lucide-react";
import { Avatar } from "@/components/ui";
import { requireOnboardedUser } from "@/server/auth/dal";
import { prisma } from "@/server/db/prisma";
import { pendingRequestCount } from "@/server/bookings";
import { unreadCount } from "@/server/messages";
import { setAvailability } from "./actions";

export const metadata: Metadata = { title: "Dashboard" };

type Step = { text: string; href?: string };
const NEXT_STEPS: Record<string, Step[]> = {
  CLIENT: [
    { text: "Find artisans who work in your area", href: "/artisans" },
    { text: "Find contractors for bigger projects", href: "/contractors" },
    { text: "Find building materials near you", href: "/search" },
  ],
  CONTRACTOR: [
    { text: "Find artisans near your sites", href: "/artisans" },
    { text: "Find building materials near your sites", href: "/search" },
    { text: "Add photos of past projects" },
    { text: "Upload your CAC certificate to get verified" },
  ],
  ARTISAN: [{ text: "Add photos of your work" }, { text: "Upload your ID to get the Verified badge" }],
  VENDOR: [
    { text: "Manage your products", href: "/vendor/products" },
    { text: "Add more store branches" },
    { text: "Upload your CAC certificate to get verified" },
  ],
  ADMIN: [{ text: "Review verification requests" }],
};

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="container-page py-8 sm:py-12">
          <div className="h-36 animate-pulse rounded-[1.75rem] bg-sand-deep" />
          <div className="mt-6 h-48 animate-pulse rounded-2xl bg-white" />
        </div>
      }
    >
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  const user = await requireOnboardedUser();
  const first = user.fullName?.split(" ")[0] ?? "there";
  const steps = NEXT_STEPS[user.role];
  return (
    <div className="container-page max-w-4xl py-6 sm:py-10">
      <div className="relative overflow-hidden rounded-[1.75rem] bg-ink p-6 text-white sm:p-8">
        <div className="absolute -top-20 -right-10 h-64 w-64 rounded-full bg-brand-600/50 blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Avatar name={user.fullName ?? user.email} size="lg" />
            <div>
              <p className="text-sm text-stone-400">Welcome back</p>
              <h1 className="font-display text-3xl font-bold">{first}</h1>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-stone-400">
                <span className="truncate">{user.email}</span>
                <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs font-semibold text-white capitalize ring-1 ring-white/15">
                  {user.role.toLowerCase()}
                </span>
              </p>
            </div>
          </div>
          <form action="/api/auth/logout" method="post">
            <button className="inline-flex h-10 items-center gap-2 rounded-full border border-white/20 px-4 text-sm font-medium text-white transition hover:bg-white/10">
              <LogOut className="h-4 w-4" /> Log out
            </button>
          </form>
        </div>
      </div>

      <div className="mt-6 space-y-4">
        <Suspense fallback={<div className="h-[76px] animate-pulse bg-sand-deep" />}>
          <Shortcuts userId={user.id} role={user.role} />
        </Suspense>
        {user.role === "ARTISAN" && <ArtisanStatus userId={user.id} />}
        {user.role === "CONTRACTOR" && <ContractorLink userId={user.id} />}

        <section className="card p-5 sm:p-6">
          <h2 className="font-display text-lg font-bold">Next steps</h2>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {steps.map((s) => (
              <li key={s.text}>
                {s.href ? (
                  <Link
                    href={s.href}
                    className="group flex h-full items-center justify-between gap-3 rounded-xl border border-line bg-white p-4 text-sm font-semibold transition hover:border-brand-200 hover:bg-brand-50"
                  >
                    {s.text}
                    <ArrowRight className="h-4 w-4 shrink-0 text-brand-600 transition group-hover:translate-x-0.5" />
                  </Link>
                ) : (
                  <div className="flex h-full items-center justify-between gap-3 rounded-xl border border-dashed border-line bg-sand/50 p-4 text-sm text-stone-500">
                    {s.text}
                    <span className="badge-muted shrink-0"><Clock className="h-3 w-3" /> Soon</span>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

/** Messages, bookings and reviews, with what needs attention. */
async function Shortcuts({ userId, role }: { userId: string; role: string }) {
  const isPro = role === "ARTISAN" || role === "CONTRACTOR";
  const [unread, pending, me] = await Promise.all([
    unreadCount(userId),
    isPro ? pendingRequestCount(userId) : Promise.resolve(0),
    prisma().user.findUnique({ where: { id: userId }, select: { ratingAvg: true, ratingCount: true } }),
  ]);
  const items = [
    { href: "/messages", icon: MessageSquare, label: "Messages", note: unread ? `${unread} unread` : "No new messages", hot: unread > 0 },
    { href: "/bookings", icon: CalendarCheck, label: "Bookings", note: pending ? `${pending} awaiting reply` : isPro ? "Requests and jobs" : "Jobs you've booked", hot: pending > 0 },
    ...(role !== "CLIENT"
      ? [{ href: "/reviews", icon: Star, label: "Reviews", note: me?.ratingCount ? `${me.ratingAvg?.toFixed(1)} from ${me.ratingCount}` : "None yet", hot: false }]
      : []),
    ...(role !== "VENDOR"
      ? [{ href: "/jobs", icon: BriefcaseBusiness, label: "Jobs", note: role === "CLIENT" ? "Post a job" : role === "ARTISAN" ? "Open jobs near you" : "Find work or post", hot: false }]
      : []),
    ...(role === "CLIENT" || role === "CONTRACTOR"
      ? [{ href: "/saved", icon: BellRing, label: "Watched prices", note: "Price drop alerts", hot: false }]
      : []),
  ];
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {items.map((i) => (
        <Link key={i.href} href={i.href} className="tile flex flex-col gap-1 p-3 sm:flex-row sm:items-center sm:gap-3 sm:p-4">
          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${i.hot ? "bg-brand-600 text-white" : "bg-brand-50 text-brand-700"}`}>
            <i.icon className="h-[18px] w-[18px]" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold">{i.label}</span>
            <span className={`block truncate text-[11px] ${i.hot ? "font-semibold text-brand-700" : "text-stone-500"}`}>{i.note}</span>
          </span>
        </Link>
      ))}
    </div>
  );
}

async function ArtisanStatus({ userId }: { userId: string }) {
  const profile = await prisma().artisanProfile.findUnique({
    where: { userId },
    select: { id: true, isAvailable: true },
  });
  if (!profile) return null;
  const on = profile.isAvailable;
  return (
    <section className={`card flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6 ${on ? "" : "border-amber-200 bg-amber-50/40"}`}>
      <div className="flex items-start gap-4">
        <span className={`mt-1 flex h-3 w-3 shrink-0 rounded-full ${on ? "bg-emerald-500 ring-4 ring-emerald-100" : "bg-stone-300 ring-4 ring-stone-100"}`} />
        <div>
          <h2 className="font-display text-lg font-bold">{on ? "Available for jobs" : "Not taking jobs"}</h2>
          <p className="mt-0.5 text-sm text-stone-600">
            {on
              ? "You show up when people nearby search for your trade."
              : "You're hidden from search until you switch this back on."}
          </p>
          <Link href={`/artisans/${profile.id}`} className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline">
            View my public profile <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
      <form action={setAvailability.bind(null, !on)}>
        <button className={on ? "btn-outline" : "btn"}>{on ? "I'm busy, hide me" : "I'm available again"}</button>
      </form>
    </section>
  );
}

async function ContractorLink({ userId }: { userId: string }) {
  const profile = await prisma().contractorProfile.findUnique({ where: { userId }, select: { id: true } });
  if (!profile) return null;
  return (
    <section className="card flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
      <div>
        <h2 className="font-display text-lg font-bold">Your company profile</h2>
        <p className="mt-0.5 text-sm text-stone-600">Clients in the states you cover can find you in contractor search.</p>
      </div>
      <Link href={`/contractors/${profile.id}`} className="btn-outline">
        View public profile <ExternalLink className="h-4 w-4" />
      </Link>
    </section>
  );
}
