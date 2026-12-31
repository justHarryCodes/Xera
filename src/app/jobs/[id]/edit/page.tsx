import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { requireOnboardedUser } from "@/server/auth/dal";
import { env } from "@/server/env";
import { getJob } from "@/server/jobs";
import { getStates, getTrades } from "@/server/lookups";
import { JobForm } from "../../new/job-form";

export const metadata: Metadata = { title: "Edit job post" };

export default function EditJobPage({ params }: PageProps<"/jobs/[id]/edit">) {
  return (
    <div className="container-page max-w-2xl py-6 sm:py-10">
      <Suspense fallback={<div className="mt-4 h-[32rem] animate-pulse border border-line bg-white" />}>
        <Edit params={params} />
      </Suspense>
    </div>
  );
}

async function Edit({ params }: { params: PageProps<"/jobs/[id]/edit">["params"] }) {
  const [{ id }, user] = await Promise.all([params, requireOnboardedUser()]);
  const job = await getJob(id);
  if (!job || job.clientId !== user.id) notFound();
  if (job.status !== "OPEN") redirect(`/jobs/${id}`);
  const [states, trades] = await Promise.all([getStates(), getTrades()]);
  const groups = new Map<string, { id: number; name: string }[]>();
  for (const t of trades) {
    const g = t.group ?? "Other";
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g)!.push({ id: t.id, name: t.name });
  }
  return (
    <>
      <Link href={`/jobs/${id}`} className="group inline-flex items-center gap-1.5 text-sm font-medium text-stone-500 hover:text-ink">
        <ArrowLeft className="h-4 w-4 transition group-hover:-translate-x-0.5" /> Back to the job
      </Link>
      <h1 className="font-display mt-3 text-xl font-bold sm:text-2xl">Edit job post</h1>
      <JobForm
        states={states}
        trades={[...groups].map(([group, items]) => ({ group, items }))}
        defaultStateId={null} defaultLgaId={null} defaultTradeId={null}
        publicBaseUrl={env().R2_PUBLIC_BASE_URL}
        job={{
          id: job.id, tradeId: job.tradeId, title: job.title, details: job.details, stateId: job.stateId, lgaId: job.lgaId,
          budgetNaira: job.budgetKobo != null ? job.budgetKobo / 100 : null, start: job.start, materials: job.materials, siteVisit: job.siteVisit, photoKeys: job.photoKeys,
        }}
      />
    </>
  );
}
