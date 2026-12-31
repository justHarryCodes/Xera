import type { BookingDetail } from "@/lib/api/v1-types";
import { reviewSchema } from "@/lib/validation/engagement";
import { ApiError, handler, jsonBody, ok, preflight, requireMember } from "@/server/api/v1";
import { bookingDetail } from "@/server/api/booking-detail";
import { ReviewError, reviewBooking } from "@/server/reviews";

export const OPTIONS = preflight;

/** Rate a completed job (the client, once). Body: { rating 1–5, body? }. Returns the booking with its review. */
export const POST = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireMember();
  const { id } = await params;
  const parsed = reviewSchema.safeParse(await jsonBody(req));
  if (!parsed.success) throw new ApiError(400, "INVALID", parsed.error.issues[0]?.message ?? "Choose a star rating.");
  try {
    await reviewBooking(user.id, id, parsed.data.rating, parsed.data.body);
  } catch (e) {
    if (e instanceof ReviewError) throw new ApiError(409, "CANNOT_REVIEW", e.message);
    throw e;
  }
  return ok<BookingDetail>(await bookingDetail(user.id, id), { status: 201 });
});
