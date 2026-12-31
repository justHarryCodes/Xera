import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, Banknote, CalendarDays, MapPin, MessageSquare } from "lucide-react";
import { ReviewForm } from "@/components/review-forms";
import { Stars } from "@/components/stars";
import { Avatar, Fact } from "@/components/ui";
import { longDate, shortTime } from "@/lib/format";
import { formatKobo } from "@/lib/money";
import { requireOnboardedUser } from "@/server/auth/dal";
import { getBookingFor } from "@/server/bookings";
import { conversationBetween } from "@/server/messages";
import { publicUrl } from "@/server/storage/r2";
import { BookingActions } from "./booking-actions";
import { StatusBadge } from "../status-badge";

export const metadata: Metadata = { title: "Booking" };

export default function BookingPage(props: PageProps<"/bookings/[id]">) {
  return (
    <div className="container-page max-w-3xl py-6 sm:py-10">
      <Suspense fallback={<div className="h-[60vh] animate-pulse border border-line bg-white" />}>
        <Booking {...props} />
      </Suspense>
    </div>
  );
}

async function Booking({ params }: PageProps<"/bookings/[id]">) {
  const [{ id }, user] = await Promise.all([params, requireOnboardedUser()]);
  const b = await getBookingFor(user.id, id);
  if (!b) notFound();
  const conv = await conversationBetween(b.clientId, b.providerId);
  const isClient = b.side === "client";
  const otherName = isClient ? (b.provider?.name ?? "Provider") : (b.client.fullName ?? "Client");
  const otherAvatar = isClient ? b.provider?.avatarKey : b.client.avatarKey;

  const timeline = [
    { at: b.createdAt, text: "Requested" },
    b.respondedAt && { at: b.respondedAt, text: b.status === "DECLINED" ? "Declined" : "Accepted" },
    b.cancelledAt && { at: b.cancelledAt, text: `Cancelled by ${b.cancelledById === b.clientId ? "client" : "provider"}` },
    b.completedAt && { at: b.completedAt, text: "Job done" },
  ].filter(Boolean) as { at: Date; text: string }[];

  return (
    <>
      <Link href={`/bookings?view=${isClient ? "sent" : "received"}`} className="group inline-flex items-center gap-1.5 text-sm font-medium text-stone-500 hover:text-ink">
        <ArrowLeft className="h-4 w-4 transition group-hover:-translate-x-0.5" /> All bookings
      </Link>

      <div className="mt-4 border border-line bg-white p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <StatusBadge status={b.status} />
            <h1 className="font-display mt-2 text-xl font-bold sm:text-2xl">{b.title}</h1>
          </div>
          <Link href={`/messages/${conv.id}`} className="btn-outline btn-sm">
            <MessageSquare className="h-4 w-4" /> Message
          </Link>
        </div>

        <div className="mt-4 flex items-center gap-3 border-y border-line py-3">
          <Avatar name={otherName} src={otherAvatar ? publicUrl(otherAvatar) : null} size="sm" />
          <div className="min-w-0 text-sm">
            <p className="text-xs text-stone-500">{isClient ? "Booked" : "Requested by"}</p>
            {isClient && b.provider ? (
              <Link href={b.provider.profileHref} className="font-semibold hover:underline">{otherName}</Link>
            ) : (
              <p className="font-semibold">{otherName}</p>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-stone-700">
          <Fact icon={CalendarDays}>{longDate(b.preferredDate)}</Fact>
          <Fact icon={MapPin}>{[b.address, b.lga.name, b.state.name].filter(Boolean).join(", ")}</Fact>
          <Fact icon={Banknote}>{b.budgetKobo != null ? `Budget ${formatKobo(b.budgetKobo)}` : "No budget given"}</Fact>
        </div>
        <p className="mt-4 text-sm leading-relaxed whitespace-pre-line text-stone-700">{b.details}</p>
        {b.declineReason && (
          <p className="mt-4 border-l-2 border-stone-300 bg-sand/60 px-3 py-2 text-sm text-stone-700">
            <span className="font-semibold">Reason:</span> {b.declineReason}
          </p>
        )}

        {b.actions.length > 0 && (
          <div className="mt-5 border-t border-line pt-5">
            {b.status === "REQUESTED" && !isClient && <p className="mb-3 text-sm text-stone-600">Can you take this job?</p>}
            {b.status === "ACCEPTED" && <p className="mb-3 text-sm text-stone-600">When the job is finished, mark it as done so {isClient ? "you" : "they"} can leave a review.</p>}
            <BookingActions bookingId={b.id} actions={b.actions} />
          </div>
        )}

        <ol className="mt-5 flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-4 text-xs text-stone-500">
          {timeline.map((t) => (
            <li key={t.text} className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-500" /> {t.text} · {shortTime(t.at)}
            </li>
          ))}
        </ol>
      </div>

      {b.status === "COMPLETED" && (
        <div className="mt-4 border border-line bg-white p-4 sm:p-6">
          <h2 className="font-display text-lg font-bold">Review</h2>
          {b.review ? (
            <div className="mt-3">
              <Stars value={b.review.rating} />
              {b.review.body && <p className="mt-2 text-sm whitespace-pre-line text-stone-700">{b.review.body}</p>}
              {b.review.reply && (
                <div className="mt-3 border-l-2 border-brand-300 bg-sand/60 px-3 py-2 text-sm">
                  <p className="text-xs font-semibold">Reply from {b.provider?.name}</p>
                  <p className="mt-0.5 whitespace-pre-line text-stone-700">{b.review.reply}</p>
                </div>
              )}
              {!isClient && !b.review.reply && <Link href="/reviews" className="mt-3 inline-block text-sm font-semibold text-brand-700 hover:underline">Reply to this review</Link>}
            </div>
          ) : isClient ? (
            <div className="mt-3">
              <ReviewForm bookingId={b.id} back={`/bookings/${b.id}`} name={otherName} />
            </div>
          ) : (
            <p className="mt-2 text-sm text-stone-500">{otherName} hasn&apos;t left a review yet.</p>
          )}
        </div>
      )}
    </>
  );
}
