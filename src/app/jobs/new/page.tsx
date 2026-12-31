import type { Metadata } from "next";
import Link from "next/link";
import { env } from "@/server/env";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { requireOnboardedUser } from "@/server/auth/dal";
import { prisma } from "@/server/db/prisma";
import { POSTER_ROLES } from "@/server/jobs";
import { getStates, getTrades } from "@/server/lookups";
import { JobForm } from "./job-form";

export const metadata: Metadata = { title: "Post a job" };

export default function NewJobPage({ searchParams }: PageProps<"/jobs/new">) {
  return (
    <div className="container-page max-w-2xl py-6 sm:py-10">
      <Link href="/jobs" className="group inline-flex items-center gap-1.5 text-sm font-medium text-stone-500 hover:text-ink">
        <ArrowLeft className="h-4 w-4 transition group-hover:-translate-x-0.5" /> Jobs
      </Link>
      <h1 className="font-display mt-3 text-xl font-bold sm:text-2xl">Post a job</h1>
      <p className="mt-1 text-sm text-stone-500">Not sure who to book? Describe the job and let pros near you reach out.</p>
      <Suspense fallback={<div className="mt-4 h-[32rem] animate-pulse border border-line bg-white" />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Form({ searchParams }: { searchParams: PageProps<"/jobs/new">["searchParams"] }) {
  const [user, raw] = await Promise.all([requireOnboardedUser(), searchParams]);
  const trade = Number(Array.isArray(raw.trade) ? raw.trade[0] : raw.trade) || null;
  if (!POSTER_ROLES.includes(user.role)) {
    return <p className="mt-4 border border-line bg-white p-4 text-sm text-stone-600">Job posts are for customers and contractors. Find open jobs on the <Link href="/jobs" className="font-semibold text-brand-700 underline">jobs page</Link>.</p>;
  }
  const [states, trades, me] = await Promise.all([
    getStates(),
    getTrades(),
    prisma().user.findUnique({ where: { id: user.id }, select: { stateId: true, lgaId: true } }),
  ]);
  const groups = new Map<string, { id: number; name: string }[]>();
  for (const t of trades) {
    const g = t.group ?? "Other";
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g)!.push({ id: t.id, name: t.name });
  }
  return (
    <JobForm
      states={states}
      trades={[...groups].map(([group, items]) => ({ group, items }))}
      defaultStateId={me?.stateId ?? null}
      defaultLgaId={me?.lgaId ?? null}
      defaultTradeId={trades.some((t) => t.id === trade) ? trade : null}
      publicBaseUrl={env().R2_PUBLIC_BASE_URL}
    />
  );
}
