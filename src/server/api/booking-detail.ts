import "server-only";
import type { BookingDetail } from "@/lib/api/v1-types";
import { STATUS_LABEL } from "@/lib/bookings";
import { getBookingFor } from "../bookings";
import { prisma } from "../db/prisma";
import { ApiError, iso, url } from "./v1";

/** One booking as the API returns it, for a user on either side (404 otherwise). */
export async function bookingDetail(userId: string, id: string): Promise<BookingDetail> {
  const b = await getBookingFor(userId, id);
  if (!b) throw new ApiError(404, "NOT_FOUND", "Booking not found.");
  const [a, z] = b.clientId < b.providerId ? [b.clientId, b.providerId] : [b.providerId, b.clientId];
  const conv = await prisma().conversation.findUnique({ where: { userAId_userBId: { userAId: a, userBId: z } }, select: { id: true } });
  return {
    id: b.id, side: b.side, status: b.status, statusLabel: STATUS_LABEL[b.status], title: b.title, details: b.details,
    preferredDate: iso(b.preferredDate), address: b.address, area: `${b.lga.name}, ${b.state.name}`, budgetKobo: b.budgetKobo,
    reason: b.declineReason, createdAt: b.createdAt.toISOString(),
    client: { id: b.client.id, name: b.client.fullName ?? "Client", avatarUrl: url(b.client.avatarKey) },
    provider: b.provider ? { id: b.provider.id, name: b.provider.name, avatarUrl: url(b.provider.avatarKey), subtitle: b.provider.subtitle } : null,
    conversationId: conv?.id ?? null,
    actions: b.actions,
    canReview: b.side === "client" && b.status === "COMPLETED" && !b.review,
    review: b.review ? { rating: b.review.rating, body: b.review.body, reply: b.review.reply, createdAt: b.review.createdAt.toISOString() } : null,
  };
}
