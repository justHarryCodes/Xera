import type { BookingItem, BookingSide, CreateBookingBody } from "@/lib/api/v1-types";
import { bookingSchema } from "@/lib/validation/engagement";
import { ApiError, handler, iso, jsonBody, ok, preflight, requireMember } from "@/server/api/v1";
import { bookingDetail } from "@/server/api/booking-detail";
import { BookingError, createBooking, listBookings } from "@/server/bookings";

export const OPTIONS = preflight;

/** Bookings. `?side=client` (booked by me) or `provider` (requests to me); pros default to provider. */
export const GET = handler(async (req) => {
  const user = await requireMember();
  const asked = req.nextUrl.searchParams.get("side");
  const side: BookingSide = asked === "client" || asked === "provider" ? asked : user.role === "ARTISAN" || user.role === "CONTRACTOR" ? "provider" : "client";
  const rows = await listBookings(user.id, side);
  return ok<BookingItem[]>(rows.map((b) => ({
    id: b.id, status: b.status, title: b.title,
    otherName: side === "client" ? b.provider?.name ?? "Provider" : b.client.fullName ?? "Client",
    area: b.lga?.name ?? null, preferredDate: iso(b.preferredDate), budgetKobo: b.budgetKobo, createdAt: b.createdAt.toISOString(),
  })));
});

/** Book an artisan or contractor. Body: CreateBookingBody. Returns the new booking (201). */
export const POST = handler(async (req) => {
  const user = await requireMember();
  const raw = (await jsonBody(req)) as Partial<CreateBookingBody>;
  // The web form sends the budget as text; accept a number here too.
  const parsed = bookingSchema.safeParse({ ...raw, budgetNaira: raw.budgetNaira != null ? String(raw.budgetNaira) : undefined });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new ApiError(400, "INVALID", issue?.message ?? "Check the booking details.", { field: issue?.path.join(".") });
  }
  try {
    const b = await createBooking(user.id, parsed.data);
    return ok(await bookingDetail(user.id, b.id), { status: 201 });
  } catch (e) {
    if (e instanceof BookingError) throw new ApiError(400, "CANNOT_BOOK", e.message);
    throw e;
  }
});
