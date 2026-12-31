import Link from "next/link";
import { Banknote, Bookmark, CalendarClock, MapPin, MessageSquareQuote } from "lucide-react";
import { START_LABEL } from "@/lib/jobs";
import { shortTime } from "@/lib/format";
import { formatKobo } from "@/lib/money";
import type { NearJob } from "@/server/jobs";

const km = (n: number | null) => (n == null ? "" : ` · ${n < 1 ? "under 1" : Math.round(n)} km`);
export const quotesLabel = (n: number) => (n === 0 ? "No quotes yet" : n === 1 ? "1 quote" : `${n} quotes`);

/** Status line for the poster's own posts. */
function mineStatus(j: NearJob) {
  if (j.status === "OPEN") return <span className="font-semibold text-emerald-700">Open · {j.notified} pros alerted</span>;
  if (j.status === "HIRED") return <span className="font-semibold text-brand-700">Hired</span>;
  if (j.status === "REMOVED") return <span className="font-semibold text-red-700">Taken down</span>;
  return <span>Closed</span>;
}

/** One job in a list. Never shows who posted it, so it is safe for visitors. */
export function JobCard({ job, mine, saved }: { job: NearJob; mine?: boolean; saved?: boolean }) {
  return (
    <Link href={`/jobs/${job.id}`} className="block px-4 py-3.5 transition hover:bg-sand/60">
      <div className="flex items-center justify-between gap-3">
        <span className="badge-brand">{job.trade.name}</span>
        <span className="flex items-center gap-2 text-[11px] text-stone-400">
          {saved && <Bookmark className="h-3.5 w-3.5 fill-brand-600 text-brand-600" aria-label="Saved" />}
          {shortTime(job.createdAt)}
        </span>
      </div>
      <p className="mt-1.5 truncate text-sm font-semibold">{job.title}</p>
      <p className="mt-0.5 line-clamp-2 text-[13px] text-stone-600">{job.details}</p>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-500">
        <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {job.lga.name}, {job.state.name}{km(job.km)}</span>
        {job.budgetKobo != null && <span className="inline-flex items-center gap-1 font-semibold text-ink"><Banknote className="h-3.5 w-3.5 text-stone-500" /> {formatKobo(job.budgetKobo)}</span>}
        <span className="inline-flex items-center gap-1"><CalendarClock className="h-3.5 w-3.5" /> {START_LABEL[job.start]}</span>
        <span className="inline-flex items-center gap-1"><MessageSquareQuote className="h-3.5 w-3.5" /> {quotesLabel(job._count.quotes)}</span>
        {mine && mineStatus(job)}
      </div>
    </Link>
  );
}

/** Square-edged tile for a sideways shelf (Discover). Like JobCard, it never shows the poster. */
export function JobTile({ job, href }: { job: NearJob; href: string }) {
  return (
    <Link href={href} className="flex h-full w-60 flex-col border border-line bg-white p-3 transition hover:border-brand-300 sm:w-64">
      <div className="flex items-center justify-between gap-2">
        <span className="badge-brand truncate">{job.trade.name}</span>
        <span className="shrink-0 text-[11px] text-stone-400">{shortTime(job.createdAt)}</span>
      </div>
      <p className="mt-2 line-clamp-2 text-sm font-semibold">{job.title}</p>
      <p className="mt-0.5 line-clamp-2 text-[13px] text-stone-600">{job.details}</p>
      <div className="mt-auto space-y-0.5 pt-2 text-xs text-stone-500">
        <p className="flex items-center gap-1 truncate"><MapPin className="h-3.5 w-3.5 shrink-0" /> {job.lga.name}{km(job.km)}</p>
        <p className="flex items-center gap-1 font-semibold text-ink"><Banknote className="h-3.5 w-3.5 shrink-0 text-stone-500" /> {job.budgetKobo != null ? formatKobo(job.budgetKobo) : "Budget not given"}</p>
        <p className="flex items-center gap-1"><MessageSquareQuote className="h-3.5 w-3.5 shrink-0" /> {quotesLabel(job._count.quotes)}</p>
      </div>
    </Link>
  );
}
