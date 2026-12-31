import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "./db/prisma";
import { displayName } from "./messages";
import { notifyUser } from "./notifications";
import { shortName } from "@/lib/format";
import { pair } from "./messages";
import { bumpCacheGeneration } from "./redis";

/**
 * Reviews only come from real dealings:
 *  - artisans and contractors: the client of a completed booking, once per booking;
 *  - vendors: someone the vendor has replied to in Messages, once per vendor.
 * The subject can reply once. users.ratingAvg / ratingCount are kept in step.
 */

export class ReviewError extends Error {}

const SEARCH_GEN = { ARTISAN: "search:artisans", CONTRACTOR: "search:contractors", VENDOR: "search:products" } as const;

async function refreshRating(tx: Prisma.TransactionClient, subjectId: string) {
  const agg = await tx.review.aggregate({ where: { subjectId }, _avg: { rating: true }, _count: true });
  await tx.user.update({
    where: { id: subjectId },
    data: { ratingAvg: agg._avg.rating ? Math.round(agg._avg.rating * 10) / 10 : null, ratingCount: agg._count },
  });
}

/** Has the vendor replied to this person in Messages? (Required to review a vendor.) */
async function vendorHasReplied(authorId: string, vendorUserId: string) {
  const conv = await prisma().conversation.findUnique({ where: { userAId_userBId: pair(authorId, vendorUserId) }, select: { id: true } });
  if (!conv) return false;
  return !!(await prisma().message.findFirst({ where: { conversationId: conv.id, senderId: vendorUserId, kind: "TEXT" }, select: { id: true } }));
}

/** Can this user review this vendor now? */
export async function vendorReviewState(authorId: string | null, vendorUserId: string) {
  if (!authorId || authorId === vendorUserId) return { canReview: false, reason: null as string | null, existing: null };
  const existing = await prisma().review.findFirst({
    where: { authorId, subjectId: vendorUserId, bookingId: null },
    select: { id: true, rating: true },
  });
  if (existing) return { canReview: false, reason: null, existing };
  const replied = await vendorHasReplied(authorId, vendorUserId);
  return { canReview: replied, reason: replied ? null : "Message this vendor first. Once they reply, you can review them.", existing: null };
}

async function finish(subjectId: string, authorName: string | null, rating: number) {
  const subject = await prisma().user.findUnique({ where: { id: subjectId }, select: { role: true } });
  if (subject?.role && subject.role in SEARCH_GEN) await bumpCacheGeneration(SEARCH_GEN[subject.role as keyof typeof SEARCH_GEN]);
  const who = authorName ? shortName(authorName) : "A customer";
  await notifyUser({
    userId: subjectId,
    kind: "REVIEW",
    title: `${who} left you a ${rating}-star review`,
    body: "Reply to thank them or add context.",
    href: "/reviews",
    email: {
      subject: `New ${rating}-star review`,
      label: "See reviews",
      lines: [`${who} left you a ${rating}-star review on Xera.`, "You can reply to it from your reviews page."],
    },
  });
}

export async function reviewBooking(authorId: string, bookingId: string, rating: number, body: string | null) {
  const b = await prisma().booking.findUnique({
    where: { id: bookingId },
    select: { clientId: true, providerId: true, status: true, review: { select: { id: true } }, client: { select: { fullName: true } } },
  });
  if (!b || b.clientId !== authorId) throw new ReviewError("Only the customer can review this booking.");
  if (b.status !== "COMPLETED") throw new ReviewError("You can review once the job is marked as done.");
  if (b.review) throw new ReviewError("You've already reviewed this booking.");
  await prisma().$transaction(async (tx) => {
    await tx.review.create({ data: { authorId, subjectId: b.providerId, bookingId, rating, body } });
    await refreshRating(tx, b.providerId);
  });
  await finish(b.providerId, b.client.fullName, rating);
}

export async function reviewVendor(authorId: string, vendorUserId: string, rating: number, body: string | null) {
  const vendor = await prisma().user.findUnique({ where: { id: vendorUserId }, select: { role: true, status: true } });
  if (!vendor || vendor.role !== "VENDOR" || vendor.status !== "ACTIVE") throw new ReviewError("Vendor not found.");
  const state = await vendorReviewState(authorId, vendorUserId);
  if (state.existing) throw new ReviewError("You've already reviewed this vendor.");
  if (!state.canReview) throw new ReviewError(state.reason ?? "You can't review this vendor.");
  const author = await prisma().user.findUniqueOrThrow({ where: { id: authorId }, select: { fullName: true } });
  try {
    await prisma().$transaction(async (tx) => {
      await tx.review.create({ data: { authorId, subjectId: vendorUserId, rating, body } });
      await refreshRating(tx, vendorUserId);
    });
  } catch (e) {
    // The partial unique index catches a double submit.
    if (e instanceof Error && "code" in e && e.code === "P2002") throw new ReviewError("You've already reviewed this vendor.");
    throw e;
  }
  await finish(vendorUserId, author.fullName, rating);
}

export async function replyToReview(userId: string, reviewId: string, reply: string) {
  const { count } = await prisma().review.updateMany({
    where: { id: reviewId, subjectId: userId, reply: null },
    data: { reply, repliedAt: new Date() },
  });
  if (count === 0) throw new ReviewError("You can reply once, to reviews about you.");
  const r = await prisma().review.findUnique({ where: { id: reviewId }, select: { authorId: true, bookingId: true } });
  if (r) {
    await notifyUser({
      userId: r.authorId,
      kind: "REVIEW",
      title: `${await displayName(userId)} replied to your review`,
      body: reply.length > 90 ? `${reply.slice(0, 90)}…` : reply,
      href: r.bookingId ? `/bookings/${r.bookingId}` : "/messages",
    });
  }
}

export type ReviewItem = {
  id: string; rating: number; body: string | null; reply: string | null; repliedAt: Date | null; createdAt: Date;
  authorName: string; authorAvatar: string | null; viaBooking: boolean; jobTitle: string | null;
};

/** Reviews about a user, newest first, plus the star breakdown. */
export async function reviewsFor(subjectId: string, take = 20) {
  const [rows, dist, user] = await Promise.all([
    prisma().review.findMany({
      where: { subjectId },
      orderBy: { createdAt: "desc" },
      take,
      select: {
        id: true, rating: true, body: true, reply: true, repliedAt: true, createdAt: true, bookingId: true,
        author: { select: { fullName: true, avatarKey: true } },
        booking: { select: { title: true } },
      },
    }),
    prisma().review.groupBy({ by: ["rating"], where: { subjectId }, _count: true }),
    prisma().user.findUnique({ where: { id: subjectId }, select: { ratingAvg: true, ratingCount: true } }),
  ]);
  const breakdown = [5, 4, 3, 2, 1].map((star) => ({ star, count: dist.find((d) => d.rating === star)?._count ?? 0 }));
  const items: ReviewItem[] = rows.map((r) => ({
    id: r.id, rating: r.rating, body: r.body, reply: r.reply, repliedAt: r.repliedAt, createdAt: r.createdAt,
    // First name and initial only: reviews are public.
    authorName: shortName(r.author.fullName), authorAvatar: r.author.avatarKey,
    viaBooking: !!r.bookingId, jobTitle: r.booking?.title ?? null,
  }));
  return { items, breakdown, avg: user?.ratingAvg ?? null, count: user?.ratingCount ?? 0 };
}
