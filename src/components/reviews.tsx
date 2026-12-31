import { CalendarCheck, MessageSquare } from "lucide-react";
import { shortTime } from "@/lib/format";
import type { ReviewItem } from "@/server/reviews";
import { publicUrl } from "@/server/storage/r2";
import { ReplyForm } from "./review-forms";
import { Stars } from "./stars";
import { Avatar } from "./ui";

/** Average, star breakdown and the list of reviews. */
export function ReviewsSection({
  data,
  subjectName,
  canReply = false,
  emptyText,
}: {
  data: { items: ReviewItem[]; breakdown: { star: number; count: number }[]; avg: number | null; count: number };
  subjectName: string;
  canReply?: boolean;
  emptyText: string;
}) {
  if (!data.count) return <p className="mt-3 text-sm text-stone-500">{emptyText}</p>;
  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center gap-6">
        <div>
          <p className="font-display text-4xl font-bold">{data.avg?.toFixed(1)}</p>
          <Stars value={data.avg ?? 0} />
          <p className="mt-1 text-xs text-stone-500">{data.count} review{data.count === 1 ? "" : "s"}</p>
        </div>
        <div className="min-w-48 flex-1 space-y-1">
          {data.breakdown.map((b) => (
            <div key={b.star} className="flex items-center gap-2 text-xs">
              <span className="w-3 text-stone-500">{b.star}</span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-sand-deep">
                <div className="h-full rounded-full bg-amber-400" style={{ width: `${(b.count / data.count) * 100}%` }} />
              </div>
              <span className="w-6 text-right text-stone-500">{b.count}</span>
            </div>
          ))}
        </div>
      </div>
      <ul className="mt-5 divide-y divide-line">
        {data.items.map((r) => (
          <li key={r.id} className="py-4">
            <div className="flex items-center gap-2.5">
              <Avatar name={r.authorName} src={r.authorAvatar ? publicUrl(r.authorAvatar) : null} size="sm" />
              <div className="min-w-0">
                <p className="text-sm font-semibold">{r.authorName}</p>
                <div className="flex items-center gap-2">
                  <Stars value={r.rating} size="xs" />
                  <span className="text-[11px] text-stone-400">{shortTime(r.createdAt)}</span>
                </div>
              </div>
            </div>
            <p className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
              {r.viaBooking ? <CalendarCheck className="h-3 w-3" /> : <MessageSquare className="h-3 w-3" />}
              {r.viaBooking ? `Booked on Xera${r.jobTitle ? ` · ${r.jobTitle}` : ""}` : "Contacted on Xera"}
            </p>
            {r.body && <p className="mt-1.5 text-sm leading-relaxed whitespace-pre-line text-stone-700">{r.body}</p>}
            {r.reply ? (
              <div className="mt-3 border-l-2 border-brand-300 bg-sand/60 px-3 py-2">
                <p className="text-xs font-semibold">Reply from {subjectName}</p>
                <p className="mt-0.5 text-sm whitespace-pre-line text-stone-700">{r.reply}</p>
              </div>
            ) : (
              canReply && <div className="mt-2"><ReplyForm reviewId={r.id} /></div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
