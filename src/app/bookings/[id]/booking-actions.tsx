"use client";

import { useActionState, useState } from "react";
import { Check, CircleCheckBig, LoaderCircle, X } from "lucide-react";
import { updateBooking, type FormState } from "@/app/bookings/actions";
import type { BookingAction } from "@/lib/bookings";

const LABEL: Record<BookingAction, string> = { accept: "Accept", decline: "Decline", cancel: "Cancel booking", complete: "Mark job as done" };
const NEEDS_REASON: BookingAction[] = ["decline", "cancel"];

export function BookingActions({ bookingId, actions }: { bookingId: string; actions: BookingAction[] }) {
  const [state, run, pending] = useActionState<FormState, FormData>(updateBooking, undefined);
  const [asking, setAsking] = useState<BookingAction | null>(null);
  if (!actions.length) return null;

  if (asking) {
    return (
      <form action={run} className="space-y-2">
        <input type="hidden" name="bookingId" value={bookingId} />
        <input type="hidden" name="action" value={asking} />
        <label htmlFor="reason" className="label">Reason (optional, they will see it)</label>
        <textarea id="reason" name="reason" maxLength={300} rows={2} className="field h-auto py-2.5" />
        {state?.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
        <div className="flex gap-2">
          <button type="submit" disabled={pending} className="btn-dark">{pending && <LoaderCircle className="h-4 w-4 animate-spin" />} {LABEL[asking]}</button>
          <button type="button" onClick={() => setAsking(null)} className="btn-ghost">Back</button>
        </div>
      </form>
    );
  }

  return (
    <form action={run} className="space-y-2">
      <input type="hidden" name="bookingId" value={bookingId} />
      <div className="flex flex-wrap gap-2">
        {actions.map((a) =>
          NEEDS_REASON.includes(a) ? (
            <button key={a} type="button" onClick={() => setAsking(a)} className="btn-outline">
              <X className="h-4 w-4" /> {LABEL[a]}
            </button>
          ) : (
            <button key={a} type="submit" name="action" value={a} disabled={pending} className={a === "accept" ? "btn" : "btn-dark"}>
              {pending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : a === "accept" ? <Check className="h-4 w-4" /> : <CircleCheckBig className="h-4 w-4" />}
              {LABEL[a]}
            </button>
          ),
        )}
      </div>
      {state?.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
    </form>
  );
}
