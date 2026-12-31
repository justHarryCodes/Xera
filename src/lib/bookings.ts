import type { BookingStatus } from "@/generated/prisma/enums";

/**
 * Booking rules, in one place so the UI and the server agree.
 *
 *   REQUESTED ──accept──▶ ACCEPTED ──complete──▶ COMPLETED
 *       │                    │
 *       ├─decline (provider) └─cancel (either) ──▶ CANCELLED
 *       └─cancel (client) ───────────────────────▶ CANCELLED
 */
export type BookingAction = "accept" | "decline" | "cancel" | "complete";
export type BookingSide = "client" | "provider";

const RULES: Record<BookingAction, { from: BookingStatus[]; by: BookingSide[]; to: BookingStatus }> = {
  accept: { from: ["REQUESTED"], by: ["provider"], to: "ACCEPTED" },
  decline: { from: ["REQUESTED"], by: ["provider"], to: "DECLINED" },
  cancel: { from: ["REQUESTED", "ACCEPTED"], by: ["client", "provider"], to: "CANCELLED" },
  complete: { from: ["ACCEPTED"], by: ["client", "provider"], to: "COMPLETED" },
};

/** The status after `action`, or null when that side can't do it now. */
export function nextStatus(current: BookingStatus, action: BookingAction, side: BookingSide): BookingStatus | null {
  const r = RULES[action];
  return r.from.includes(current) && r.by.includes(side) ? r.to : null;
}

/** Actions this side can take on a booking in this status (for the buttons). */
export function availableActions(current: BookingStatus, side: BookingSide): BookingAction[] {
  // Providers can't cancel a request they haven't answered: they decline it.
  return (Object.keys(RULES) as BookingAction[]).filter(
    (a) => nextStatus(current, a, side) && !(a === "cancel" && side === "provider" && current === "REQUESTED"),
  );
}

export const OPEN_STATUSES: BookingStatus[] = ["REQUESTED", "ACCEPTED"];

export const STATUS_LABEL: Record<BookingStatus, string> = {
  REQUESTED: "Awaiting reply",
  ACCEPTED: "Accepted",
  DECLINED: "Declined",
  CANCELLED: "Cancelled",
  COMPLETED: "Completed",
};

/** System message posted in the conversation when a booking changes. */
export function statusMessage(to: BookingStatus, title: string, reason?: string | null): string {
  switch (to) {
    case "REQUESTED": return `New booking request: “${title}”`;
    case "ACCEPTED": return `Booking accepted: “${title}”`;
    case "DECLINED": return `Booking declined: “${title}”${reason ? `. Reason: ${reason}` : ""}`;
    case "CANCELLED": return `Booking cancelled: “${title}”${reason ? `. Reason: ${reason}` : ""}`;
    case "COMPLETED": return `Job marked as done: “${title}”`;
  }
}
