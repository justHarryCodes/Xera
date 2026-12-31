import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { Avatar } from "@/components/ui";
import { todayInLagos } from "@/lib/validation/engagement";
import { requireOnboardedUser } from "@/server/auth/dal";
import { bookableProvider } from "@/server/bookings";
import { prisma } from "@/server/db/prisma";
import { getStates } from "@/server/lookups";
import { publicUrl } from "@/server/storage/r2";
import { BookingForm } from "./booking-form";

export const metadata: Metadata = { title: "Book" };

export default function BookPage(props: PageProps<"/book/[providerId]">) {
  return (
    <div className="container-page max-w-2xl py-6 sm:py-10">
      <Suspense fallback={<div className="h-[70vh] animate-pulse border border-line bg-white" />}>
        <Book {...props} />
      </Suspense>
    </div>
  );
}

async function Book({ params }: PageProps<"/book/[providerId]">) {
  const [{ providerId }, user] = await Promise.all([params, requireOnboardedUser()]);
  const provider = await bookableProvider(providerId);
  if (!provider || provider.id === user.id) notFound();
  const [states, me] = await Promise.all([
    getStates(),
    prisma().user.findUnique({ where: { id: user.id }, select: { stateId: true, lgaId: true } }),
  ]);
  return (
    <>
      <Link href={provider.profileHref} className="group inline-flex items-center gap-1.5 text-sm font-medium text-stone-500 hover:text-ink">
        <ArrowLeft className="h-4 w-4 transition group-hover:-translate-x-0.5" /> Back to profile
      </Link>
      <div className="mt-4 flex items-center gap-3 border border-line bg-white p-4">
        <Avatar name={provider.name} src={provider.avatarKey ? publicUrl(provider.avatarKey) : null} square={provider.kind === "contractor"} />
        <div className="min-w-0">
          <p className="text-xs font-medium text-stone-500">Booking request to</p>
          <p className="truncate font-semibold">{provider.name}</p>
          <p className="text-xs text-brand-700">{provider.subtitle}</p>
        </div>
      </div>
      <BookingForm
        providerId={provider.id}
        providerName={provider.name}
        states={states}
        today={todayInLagos()}
        defaultStateId={me?.stateId ?? null}
        defaultLgaId={me?.lgaId ?? null}
      />
    </>
  );
}
