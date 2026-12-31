import type { BookingAction, BookingActionBody, BookingDetail } from "@/lib/api/v1-types";
import { reasonSchema } from "@/lib/validation/engagement";
import { ApiError, handler, jsonBody, ok, preflight, requireMember } from "@/server/api/v1";
import { bookingDetail } from "@/server/api/booking-detail";
import { BookingError, changeBooking } from "@/server/bookings";

export const OPTIONS = preflight;

const ACTIONS: BookingAction[] = ["accept", "decline", "cancel", "complete"];

/** One booking, for either side. */
export const GET = handler<{ id: string }>(async (_req, { params }) => {
  const user = await requireMember();
  return ok<BookingDetail>(await bookingDetail(user.id, (await params).id));
});

/** Accept, decline, cancel or mark done. Body: { action, reason? }. Returns the updated booking. */
export const POST = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireMember();
  const { id } = await params;
  const body = (await jsonBody(req)) as Partial<BookingActionBody>;
  if (!body.action || !ACTIONS.includes(body.action)) throw new ApiError(400, "INVALID", "Unknown action.");
  const reason = reasonSchema.safeParse(body.reason ?? undefined);
  if (!reason.success) throw new ApiError(400, "INVALID", "Keep the reason under 300 characters.");
  try {
    await changeBooking(user.id, id, body.action, body.action === "decline" || body.action === "cancel" ? reason.data : null);
  } catch (e) {
    if (e instanceof BookingError) throw new ApiError(409, "CANNOT_CHANGE", e.message);
    throw e;
  }
  return ok<BookingDetail>(await bookingDetail(user.id, id));
});
