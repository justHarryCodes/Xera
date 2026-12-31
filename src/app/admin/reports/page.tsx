import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Flag, ShieldCheck } from "lucide-react";
import { resolveReportAction } from "@/app/jobs/actions";
import { EmptyState } from "@/components/ui";
import { REPORT_REASON_LABEL } from "@/lib/jobs";
import { shortTime } from "@/lib/format";
import { requireRole } from "@/server/auth/dal";
import { reportQueue } from "@/server/job-reports";

export const metadata: Metadata = { title: "Reported jobs", robots: { index: false } };

export default function ReportsPage() {
  return (
    <div className="container-page max-w-3xl py-6 sm:py-10">
      <h1 className="font-display text-xl font-bold sm:text-2xl">Reported jobs</h1>
      <p className="mt-0.5 text-sm text-stone-500">Take a post down if it breaks the rules; the poster is told. Dismiss to keep it up.</p>
      <Suspense fallback={<div className="mt-4 h-72 animate-pulse border border-line bg-white" />}>
        <Queue />
      </Suspense>
    </div>
  );
}

async function Queue() {
  await requireRole("ADMIN");
  const queue = await reportQueue();
  if (!queue.length) return <div className="mt-5"><EmptyState icon={<ShieldCheck className="h-6 w-6" />} title="Nothing to review">New reports show up here.</EmptyState></div>;
  return (
    <ul className="mt-5 space-y-3">
      {queue.map(({ job, reports }) => (
        <li key={job.id} className="border border-line bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="badge-brand">{job.trade.name}</span>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700"><Flag className="h-3.5 w-3.5" /> {reports.length} report{reports.length === 1 ? "" : "s"}</span>
          </div>
          <Link href={`/jobs/${job.id}`} className="mt-1.5 block font-semibold hover:underline">{job.title}</Link>
          <p className="mt-0.5 line-clamp-3 text-[13px] text-stone-600">{job.details}</p>
          <p className="mt-1 text-xs text-stone-500">{job.lga.name} · posted {shortTime(job.createdAt)} by {job.client.fullName ?? job.client.email} · {job.status.toLowerCase()}</p>
          <ul className="mt-3 space-y-1.5 border-t border-line pt-3 text-sm">
            {reports.map((r) => (
              <li key={r.id}>
                <span className="font-semibold">{REPORT_REASON_LABEL[r.reason]}</span>
                <span className="text-stone-500"> · {r.reporter.fullName ?? r.reporter.email} · {shortTime(r.createdAt)}</span>
                {r.note && <p className="text-[13px] text-stone-600">“{r.note}”</p>}
              </li>
            ))}
          </ul>
          <div className="mt-3 flex gap-2">
            <form action={resolveReportAction}>
              <input type="hidden" name="jobId" value={job.id} /><input type="hidden" name="action" value="remove" />
              <button className="btn btn-sm">Take down</button>
            </form>
            <form action={resolveReportAction}>
              <input type="hidden" name="jobId" value={job.id} /><input type="hidden" name="action" value="dismiss" />
              <button className="btn-outline btn-sm">Dismiss</button>
            </form>
          </div>
        </li>
      ))}
    </ul>
  );
}
