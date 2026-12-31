import "server-only";
import { OPEN_STATUSES, availableActions, nextStatus, statusMessage, type BookingAction, type BookingSide } from "@/lib/bookings";
import { formatKobo } from "@/lib/money";
import type { BookingInput } from "@/lib/validation/engagement";
import { prisma } from "./db/prisma";
import { notifyUser } from "./notifications";
import { conversationBetween, postMessage } from "./messages";
import { allow } from "./redis";

/**
 * Bookings: a client asks an artisan or contractor to do a job. Every change
 * posts a system message in their conversation and emails the other side.
 */

export class BookingError extends Error {}

/** Who can be booked, and how they are named. Null if this user isn't bookable. */
export async function bookableProvider(userId: string) {
  const u = await prisma().user.findUnique({
    where: { id: userId },
    select: {
      id: true, email: true, status: true, role: true, fullName: true, avatarKey: true,
      artisanProfile: { select: { id: true, primaryTrade: { select: { name: true } } } },
      contractorProfile: { select: { id: true, companyName: true, logoKey: true } },
    },
  });
  if (!u || u.status !== "ACTIVE") return null;
  if (u.role === "ARTISAN" && u.artisanProfile) {
    return {
      id: u.id, email: u.email, kind: "artisan" as const, name: u.fullName ?? "Artisan", avatarKey: u.avatarKey,
      subtitle: u.artisanProfile.primaryTrade.name, profileHref: `/artisans/${u.artisanProfile.id}`,
    };
  }
  if (u.role === "CONTRACTOR" && u.contractorProfile) {
    return {
      id: u.id, email: u.email, kind: "contractor" as const, name: u.contractorProfile.companyName, avatarKey: u.contractorProfile.logoKey,
      subtitle: "Contractor", profileHref: `/contractors/${u.contractorProfile.id}`,
    };
  }
  return null;
}

export async function createBooking(clientId: string, input: BookingInput) {
  if (clientId === input.providerId) throw new BookingError("You can't book yourself.");
  const provider = await bookableProvider(input.providerId);
  if (!provider) throw new BookingError("This person isn't taking bookings.");

  const lga = await prisma().lga.findUnique({ where: { id: input.lgaId }, select: { stateId: true, name: true } });
  if (!lga || lga.stateId !== input.stateId) throw new BookingError("Choose an LGA in the selected state.");

  const pending = await prisma().booking.count({ where: { clientId, providerId: provider.id, status: "REQUESTED" } });
  if (pending > 0) throw new BookingError("You already have a request waiting for their reply.");
  if (!(await allow(`booking:${clientId}`, 10, 24 * 3600))) throw new BookingError("You've sent a lot of requests today. Try again tomorrow.");

  const client = await prisma().user.findUniqueOrThrow({ where: { id: clientId }, select: { fullName: true, email: true } });

  const booking = await prisma().$transaction(async (tx) => {
    const b = await tx.booking.create({
      data: {
        clientId, providerId: provider.id, title: input.title, details: input.details,
        preferredDate: new Date(`${input.preferredDate}T00:00:00Z`), stateId: input.stateId, lgaId: input.lgaId,
        address: input.address, budgetKobo: input.budgetNaira != null ? input.budgetNaira * 100 : null,
      },
      select: { id: true, title: true },
    });
    const conv = await conversationBetween(clientId, provider.id, tx);
    await postMessage(conv.id, clientId, statusMessage("REQUESTED", b.title), { kind: "SYSTEM", bookingId: b.id }, tx);
    return b;
  });

  const who = client.fullName ?? "A Xera member";
  await notifyUser({
    userId: provider.id,
    kind: "BOOKING",
    title: `New booking request from ${who}`,
    body: `“${booking.title}” in ${lga.name}, ${input.preferredDate}`,
    href: `/bookings/${booking.id}`,
    email: {
      subject: `New booking request: ${booking.title}`,
      label: "View request",
      lines: [
        `${who} would like to book you for “${booking.title}” in ${lga.name} on ${input.preferredDate}.`,
        input.budgetNaira ? `Budget: ${formatKobo(input.budgetNaira * 100)}` : "No budget given.",
        "Accept or decline it on Xera.",
      ],
    },
  });
  return booking;
}

/** The booking if this user is on either side, with which side they're on. */
export async function getBookingFor(userId: string, bookingId: string) {
  const b = await prisma().booking.findUnique({
    where: { id: bookingId },
    select: {
      id: true, clientId: true, providerId: true, title: true, details: true, preferredDate: true, address: true,
      budgetKobo: true, status: true, declineReason: true, cancelledById: true, createdAt: true, respondedAt: true,
      completedAt: true, cancelledAt: true,
      lga: { select: { name: true } }, state: { select: { name: true } },
      client: { select: { id: true, fullName: true, avatarKey: true, email: true } },
      review: { select: { id: true, rating: true, body: true, reply: true, repliedAt: true, createdAt: true } },
    },
  });
  if (!b || (b.clientId !== userId && b.providerId !== userId)) return null;
  const side: BookingSide = b.clientId === userId ? "client" : "provider";
  const provider = await bookableProvider(b.providerId);
  return { ...b, side, provider, actions: availableActions(b.status, side) };
}

export async function changeBooking(userId: string, bookingId: string, action: BookingAction, reason: string | null) {
  const b = await prisma().booking.findUnique({
    where: { id: bookingId },
    select: { id: true, clientId: true, providerId: true, status: true, title: true },
  });
  if (!b || (b.clientId !== userId && b.providerId !== userId)) throw new BookingError("Booking not found.");
  const side: BookingSide = b.clientId === userId ? "client" : "provider";
  const to = nextStatus(b.status, action, side);
  if (!to) throw new BookingError("That can't be done to this booking now.");

  const now = new Date();
  await prisma().$transaction(async (tx) => {
    // Guard against a double click or a race: only move from the status we read.
    const { count } = await tx.booking.updateMany({
      where: { id: b.id, status: b.status },
      data: {
        status: to,
        ...(to === "ACCEPTED" || to === "DECLINED" ? { respondedAt: now } : {}),
        ...(to === "DECLINED" ? { declineReason: reason } : {}),
        ...(to === "CANCELLED" ? { cancelledAt: now, cancelledById: userId, declineReason: reason } : {}),
        ...(to === "COMPLETED" ? { completedAt: now } : {}),
      },
    });
    if (count === 0) throw new BookingError("This booking was just updated. Refresh and try again.");
    const conv = await conversationBetween(b.clientId, b.providerId, tx);
    await postMessage(conv.id, userId, statusMessage(to, b.title, reason), { kind: "SYSTEM", bookingId: b.id }, tx);
  });

  const otherId = side === "client" ? b.providerId : b.clientId;
  const askReview = to === "COMPLETED" && side === "provider";
  const lines = askReview
    ? [statusMessage(to, b.title), "How did it go? Leave a review to help others choose."]
    : [statusMessage(to, b.title, reason)];
  await notifyUser({
    userId: otherId,
    kind: "BOOKING",
    title: statusMessage(to, b.title),
    body: askReview ? "How did it go? Leave a review." : reason,
    href: `/bookings/${b.id}`,
    email: { subject: statusMessage(to, b.title), lines, label: "View booking" },
  });
  return to;
}

export type BookingListItem = Awaited<ReturnType<typeof listBookings>>[number];

/** Bookings the user made or received, open ones first. */
export async function listBookings(userId: string, side: BookingSide) {
  const rows = await prisma().booking.findMany({
    where: side === "client" ? { clientId: userId } : { providerId: userId },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true, title: true, status: true, preferredDate: true, createdAt: true, budgetKobo: true, providerId: true,
      lga: { select: { name: true } },
      client: { select: { fullName: true, avatarKey: true } },
      review: { select: { rating: true } },
    },
  });
  const providers = new Map(
    await Promise.all(
      [...new Set(rows.map((r) => r.providerId))].map(async (id) => [id, await bookableProvider(id)] as const),
    ),
  );
  return rows
    .map((r) => ({ ...r, provider: providers.get(r.providerId) ?? null }))
    .sort((a, b) => Number(OPEN_STATUSES.includes(b.status)) - Number(OPEN_STATUSES.includes(a.status)));
}

/** Requests waiting for this provider's answer (dashboard badge). */
export function pendingRequestCount(userId: string) {
  return prisma().booking.count({ where: { providerId: userId, status: "REQUESTED" } });
}
