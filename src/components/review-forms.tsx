"use client";

import { useActionState, useState } from "react";
import { LoaderCircle, Star } from "lucide-react";
import { submitReply, submitReview, type FormState } from "@/app/bookings/actions";
import { cx } from "./ui";

const WORDS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

/** Star picker plus optional comment. Pass bookingId (artisans, contractors) or vendorUserId. */
export function ReviewForm({ bookingId, vendorUserId, back, name }: { bookingId?: string; vendorUserId?: string; back: string; name: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(submitReview, undefined);
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const shown = hover || rating;
  return (
    <form action={action} className="space-y-3">
      {bookingId && <input type="hidden" name="bookingId" value={bookingId} />}
      {vendorUserId && <input type="hidden" name="vendorUserId" value={vendorUserId} />}
      <input type="hidden" name="back" value={back} />
      <input type="hidden" name="rating" value={rating || ""} />
      <div>
        <p className="text-sm font-semibold">How was {name}?</p>
        <div className="mt-2 flex items-center gap-3" onMouseLeave={() => setHover(0)}>
          <div role="radiogroup" aria-label="Rating" className="flex gap-1">
            {[1, 2, 3, 4, 5].map((i) => (
              <button
                key={i}
                type="button"
                role="radio"
                aria-checked={rating === i}
                aria-label={`${i} star${i > 1 ? "s" : ""}`}
                onClick={() => setRating(i)}
                onMouseEnter={() => setHover(i)}
                className="rounded p-0.5 transition hover:scale-110"
              >
                <Star className={cx("h-8 w-8", i <= shown ? "fill-amber-400 text-amber-400" : "fill-stone-100 text-stone-300")} />
              </button>
            ))}
          </div>
          <span className="text-sm font-medium text-stone-600">{WORDS[shown]}</span>
        </div>
      </div>
      <textarea name="body" rows={3} maxLength={1500} placeholder="What went well? What could be better? (optional)" className="field h-auto py-3" />
      {state?.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
      <button type="submit" disabled={pending || !rating} className="btn disabled:opacity-50">
        {pending && <LoaderCircle className="h-4 w-4 animate-spin" />} Post review
      </button>
    </form>
  );
}

export function ReplyForm({ reviewId }: { reviewId: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(submitReply, undefined);
  const [open, setOpen] = useState(false);
  if (!open) {
    return <button type="button" onClick={() => setOpen(true)} className="text-sm font-semibold text-brand-700 hover:underline">Reply</button>;
  }
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="reviewId" value={reviewId} />
      <textarea name="reply" required minLength={2} maxLength={1000} rows={2} placeholder="Thank them, or explain. You can reply once." className="field h-auto py-2.5" />
      {state?.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={pending} className="btn btn-sm">{pending && <LoaderCircle className="h-4 w-4 animate-spin" />} Post reply</button>
        <button type="button" onClick={() => setOpen(false)} className="btn-ghost btn-sm">Cancel</button>
      </div>
    </form>
  );
}
