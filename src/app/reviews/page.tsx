import type { Metadata } from "next";
import { Suspense } from "react";
import { Star } from "lucide-react";
import { ReviewsSection } from "@/components/reviews";
import { EmptyState } from "@/components/ui";
import { requireOnboardedUser } from "@/server/auth/dal";
import { prisma } from "@/server/db/prisma";
import { reviewsFor } from "@/server/reviews";

export const metadata: Metadata = { title: "Your reviews" };

export default function ReviewsPage() {
  return (
    <div className="container-page max-w-3xl py-6 sm:py-10">
      <h1 className="font-display text-xl font-bold sm:text-2xl">Your reviews</h1>
      <Suspense fallback={<div className="mt-5 h-72 animate-pulse border border-line bg-white" />}>
        <Reviews />
      </Suspense>
    </div>
  );
}

async function Reviews() {
  const user = await requireOnboardedUser();
  const [data, me] = await Promise.all([
    reviewsFor(user.id, 100),
    prisma().user.findUnique({
      where: { id: user.id },
      select: { fullName: true, contractorProfile: { select: { companyName: true } }, vendorProfile: { select: { businessName: true } } },
    }),
  ]);
  const name = me?.vendorProfile?.businessName ?? me?.contractorProfile?.companyName ?? me?.fullName ?? "you";
  if (!data.count) {
    return (
      <div className="mt-5">
        <EmptyState icon={<Star className="h-6 w-6" />} title="No reviews yet">
          {user.role === "VENDOR"
            ? "Customers you reply to in Messages can review your store."
            : user.role === "CLIENT"
              ? "Reviews are for artisans, contractors and vendors. You can review people you've booked."
              : "When a booking is marked as done, your customer can review you here."}
        </EmptyState>
      </div>
    );
  }
  return (
    <div className="mt-5 border border-line bg-white p-4 sm:p-6">
      <ReviewsSection data={data} subjectName={name} canReply emptyText="" />
    </div>
  );
}
