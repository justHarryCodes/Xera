import type { BookingStatus } from "@/generated/prisma/enums";
import { STATUS_LABEL } from "@/lib/bookings";
import { cx } from "@/components/ui";

const TONE: Record<BookingStatus, string> = {
  REQUESTED: "bg-amber-50 text-amber-800 ring-amber-200",
  ACCEPTED: "bg-sky-50 text-sky-800 ring-sky-200",
  COMPLETED: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  DECLINED: "bg-stone-100 text-stone-600 ring-stone-200",
  CANCELLED: "bg-stone-100 text-stone-600 ring-stone-200",
};

export function StatusBadge({ status }: { status: BookingStatus }) {
  return <span className={cx("inline-flex px-2 py-0.5 text-[11px] font-semibold ring-1", TONE[status])}>{STATUS_LABEL[status]}</span>;
}
