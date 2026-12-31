import { Star } from "lucide-react";
import { cx } from "./ui";

/** Read-only stars, e.g. ★★★★☆. Half stars round to the nearest whole. */
export function Stars({ value, size = "sm", className }: { value: number; size?: "xs" | "sm" | "md"; className?: string }) {
  const s = { xs: "h-3 w-3", sm: "h-4 w-4", md: "h-5 w-5" }[size];
  const full = Math.round(value);
  return (
    <span className={cx("inline-flex items-center gap-0.5", className)} aria-label={`${value} out of 5 stars`} role="img">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={cx(s, i <= full ? "fill-amber-400 text-amber-400" : "fill-stone-200 text-stone-200")} />
      ))}
    </span>
  );
}

/** Compact rating for cards: "★ 4.8 (12)", or nothing when there are no reviews. */
export function RatingBadge({ avg, count, className }: { avg: number | null; count: number; className?: string }) {
  if (!count || avg == null) return null;
  return (
    <span className={cx("inline-flex items-center gap-0.5 text-[11px] font-semibold text-ink", className)}>
      <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
      {avg.toFixed(1)}
      <span className="font-normal text-stone-500">({count})</span>
    </span>
  );
}

/** Profile header line: ★★★★☆ 4.6 · 12 reviews, or "No reviews yet". */
export function RatingLine({ avg, count }: { avg: number | null; count: number }) {
  if (!count || avg == null) return <span className="text-sm text-stone-500">No reviews yet</span>;
  return (
    <a href="#reviews" className="inline-flex items-center gap-1.5 text-sm hover:underline">
      <Stars value={avg} size="xs" />
      <span className="font-semibold">{avg.toFixed(1)}</span>
      <span className="text-stone-500">· {count} review{count === 1 ? "" : "s"}</span>
    </a>
  );
}
