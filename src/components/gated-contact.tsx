import "server-only";
import Link from "next/link";
import { CalendarPlus, LockKeyhole, MessageCircle, MessageSquare, PhoneCall } from "lucide-react";
import { startConversation } from "@/app/messages/actions";
import { telHref, whatsappHref } from "@/lib/contact";
import { getCurrentUser } from "@/server/auth/dal";
import { prisma } from "@/server/db/prisma";

/**
 * A person's phone number, shown only to signed-in users: it keeps scrapers off
 * individuals' numbers and means every contact comes from a real account.
 * Render inside <Suspense> (reads the session).
 */
export async function GatedContact({
  userId,
  name,
  nextPath,
  whatsappText,
  bookable = false,
}: {
  userId: string;
  name: string; // "Emeka", "Adeyemi Builders"
  nextPath: string; // where to come back to after signing in
  whatsappText: string;
  /** Artisans and contractors take bookings; vendors only messages. */
  bookable?: boolean;
}) {
  const viewer = await getCurrentUser();
  if (!viewer) {
    return (
      <div>
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sand text-stone-600">
            <LockKeyhole className="h-5 w-5" />
          </span>
          <div>
            <p className="font-semibold">Contact {name}</p>
            <p className="text-sm text-stone-500">Sign in free with just your email to {bookable ? "book, message or call" : "message or call"}.</p>
          </div>
        </div>
        <Link href={`/login?next=${encodeURIComponent(nextPath)}`} className="btn mt-4 w-full">
          Sign in to contact
        </Link>
      </div>
    );
  }
  if (viewer.id === userId) return <p className="text-sm text-stone-500">This is your public profile.</p>;
  const user = await prisma().user.findUnique({ where: { id: userId }, select: { phone: true } });
  const phone = user?.phone;
  const onXera = viewer.role ? (
    <div className={bookable ? "grid grid-cols-2 gap-2" : "grid"}>
      {bookable && (
        <Link href={`/book/${userId}`} className="btn">
          <CalendarPlus className="h-4 w-4" /> Book
        </Link>
      )}
      <form action={startConversation}>
        <input type="hidden" name="recipientId" value={userId} />
        <button type="submit" className={bookable ? "btn-outline w-full" : "btn w-full"}>
          <MessageSquare className="h-4 w-4" /> Message
        </button>
      </form>
    </div>
  ) : (
    <Link href="/onboarding" className="btn w-full">Finish signing up to book or message</Link>
  );
  if (!phone) {
    return (
      <div>
        {onXera}
        <p className="mt-3 text-xs text-stone-500">No phone number on file yet.</p>
      </div>
    );
  }
  return (
    <div>
      {onXera}
      <div className="my-4 border-t border-line" />
      <p className="text-xs font-medium text-stone-500">Phone</p>
      <p className="font-display mt-0.5 text-xl font-bold tracking-tight">{phone}</p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <a className="btn-dark" href={telHref(phone)}>
          <PhoneCall className="h-4 w-4" /> Call
        </a>
        <a
          className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-emerald-600 px-5 text-[15px] font-semibold text-white transition hover:bg-emerald-700"
          href={whatsappHref(phone, whatsappText)}
          target="_blank"
          rel="noopener noreferrer"
        >
          <MessageCircle className="h-4 w-4" /> WhatsApp
        </a>
      </div>
      <p className="mt-3 text-xs text-stone-500">Say you found them on Xera.</p>
    </div>
  );
}
