"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { BookingAction } from "@/lib/bookings";
import { bookingSchema, reasonSchema, reviewSchema, replySchema } from "@/lib/validation/engagement";
import { requireOnboardedUser } from "@/server/auth/dal";
import { BookingError, changeBooking, createBooking } from "@/server/bookings";
import { ReviewError, replyToReview, reviewBooking, reviewVendor } from "@/server/reviews";

export type FormState = { error?: string; fieldErrors?: Record<string, string>; ok?: boolean } | undefined;

export async function requestBooking(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireOnboardedUser();
  const parsed = bookingSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] ??= i.message;
    return { fieldErrors };
  }
  let id: string;
  try {
    id = (await createBooking(user.id, parsed.data)).id;
  } catch (e) {
    if (e instanceof BookingError) return { error: e.message };
    throw e;
  }
  redirect(`/bookings/${id}`);
}

const ACTIONS: BookingAction[] = ["accept", "decline", "cancel", "complete"];

export async function updateBooking(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireOnboardedUser();
  const id = String(formData.get("bookingId") ?? "");
  const action = String(formData.get("action") ?? "") as BookingAction;
  if (!ACTIONS.includes(action)) return { error: "Unknown action." };
  const reason = reasonSchema.safeParse(formData.get("reason") ?? undefined);
  if (!reason.success) return { error: "Keep the reason under 300 characters." };
  try {
    await changeBooking(user.id, id, action, reason.data);
  } catch (e) {
    if (e instanceof BookingError) return { error: e.message };
    throw e;
  }
  revalidatePath(`/bookings/${id}`);
  revalidatePath("/bookings");
  return undefined;
}

export async function submitReview(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireOnboardedUser();
  const parsed = reviewSchema.safeParse({ rating: formData.get("rating") ?? "", body: formData.get("body") ?? undefined });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const bookingId = formData.get("bookingId");
  const vendorUserId = formData.get("vendorUserId");
  const back = String(formData.get("back") ?? "/bookings");
  try {
    if (bookingId) await reviewBooking(user.id, String(bookingId), parsed.data.rating, parsed.data.body);
    else if (vendorUserId) await reviewVendor(user.id, String(vendorUserId), parsed.data.rating, parsed.data.body);
    else return { error: "Nothing to review." };
  } catch (e) {
    if (e instanceof ReviewError) return { error: e.message };
    throw e;
  }
  revalidatePath(back);
  return undefined;
}

export async function submitReply(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireOnboardedUser();
  const parsed = replySchema.safeParse(formData.get("reply") ?? "");
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  try {
    await replyToReview(user.id, String(formData.get("reviewId") ?? ""), parsed.data);
  } catch (e) {
    if (e instanceof ReviewError) return { error: e.message };
    throw e;
  }
  revalidatePath("/reviews");
  return undefined;
}
