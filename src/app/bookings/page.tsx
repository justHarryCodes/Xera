import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CalendarCheck, ChevronRight } from "lucide-react";
import { Avatar, EmptyState, cx } from "@/components/ui";
import { longDate } from "@/lib/format";
import { requireOnboardedUser } from "@/server/auth/dal";
import { listBookings } from "@/server/bookings";
import { publicUrl } from "@/server/storage/r2";
import { StatusBadge } from "./status-badge";

export const metadata: Metadata = { title: "Bookings" };

export default function BookingsPage(props: PageProps<"/bookings">) {
  return (
    <div className="container-page max-w-3xl py-6 sm:py-10">
      <h1 className="font-display text-xl font-bold sm:text-2xl">Bookings</h1>
      <Suspense fallback={<div className="mt-5 h-72 animate-pulse border border-line bg-white" />}>
        <Bookings {...props} />
      </Suspense>
    </div>
  );
}

async function Bookings({ searchParams }: PageProps<"/bookings">) {
  const [raw, user] = await Promise.all([searchParams, requireOnboardedUser()]);
  const isPro = user.role === "ARTISAN" || user.role === "CONTRACTOR";
  // Pros land on requests to them; everyone else on bookings they made.
  const view = raw.view === "sent" || raw.view === "received" ? raw.view : isPro ? "received" : "sent";
  const rows = await listBookings(user.id, view === "sent" ? "client" : "provider");

  return (
    <>
      {isPro && (
        <div role="tablist" className="mt-4 inline-flex border border-line bg-white p-0.5">
          {(
            [
              ["received", "Requests to me"],
              ["sent", "Booked by me"],
            ] as const
          ).map(([v, label]) => (
            <Link
              key={v}
              role="tab"
              aria-selected={view === v}
              href={`/bookings?view=${v}`}
              className={cx("px-3.5 py-1.5 text-[13px] font-semibold", view === v ? "bg-ink text-white" : "text-stone-500 hover:text-ink")}
            >
              {label}
            </Link>
          ))}
        </div>
      )}

      {rows.length === 0 ? (
        <div className="mt-5">
          <EmptyState
            icon={<CalendarCheck className="h-6 w-6" />}
            title={view === "received" ? "No requests yet" : "No bookings yet"}
            action={view === "sent" ? <Link href="/artisans" className="btn">Find an artisan</Link> : undefined}
          >
            {view === "received"
              ? "When someone books you, it shows up here and in your email."
              : "Tap Book on an artisan or contractor's profile to send a job request."}
          </EmptyState>
        </div>
      ) : (
        <ul className="mt-5 divide-y divide-line border border-line bg-white">
          {rows.map((b) => {
            const name = view === "sent" ? (b.provider?.name ?? "Provider") : (b.client.fullName ?? "Client");
            const avatar = view === "sent" ? b.provider?.avatarKey : b.client.avatarKey;
            return (
              <li key={b.id}>
                <Link href={`/bookings/${b.id}`} className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-sand/60">
                  <Avatar name={name} src={avatar ? publicUrl(avatar) : null} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-semibold">{b.title}</p>
                    </div>
                    <p className="truncate text-[13px] text-stone-500">{name} · {b.lga.name} · {longDate(b.preferredDate)}</p>
                    <div className="mt-1 flex items-center gap-2">
                      <StatusBadge status={b.status} />
                      {b.status === "COMPLETED" && view === "sent" && !b.review && <span className="text-[11px] font-semibold text-brand-700">Leave a review</span>}
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-stone-300" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
