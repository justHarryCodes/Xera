import type { BookingProvider } from "@/lib/api/v1-types";
import { ApiError, handler, ok, preflight, url } from "@/server/api/v1";
import { bookableProvider } from "@/server/bookings";

export const OPTIONS = preflight;

/** The artisan or contractor a booking form is for. 404 when this user can't be booked. */
export const GET = handler<{ userId: string }>(async (_req, { params }) => {
  const p = await bookableProvider((await params).userId);
  if (!p) throw new ApiError(404, "NOT_BOOKABLE", "This person isn't taking bookings.");
  return ok<BookingProvider>({ id: p.id, kind: p.kind, name: p.name, avatarUrl: url(p.avatarKey), subtitle: p.subtitle });
});
