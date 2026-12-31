import { flashError } from "@/server/http";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BellPlus, BellRing, BriefcaseBusiness, MapPin, Plus, SlidersHorizontal, Trash2 } from "lucide-react";
import { EmptyState, cx } from "@/components/ui";
import { filtersToQuery, hasFilters, parseJobFilters, POSTED_CHOICES, QUOTE_STATUS_LABEL, RADIUS_CHOICES, type JobFilters, type QuoteStatus } from "@/lib/jobs";
import { formatKobo } from "@/lib/money";
import { parseLocation } from "@/lib/search-params";
import { getCurrentUser } from "@/server/auth/dal";
import { alertLabel, jobsArea, listAlerts, myJobs, openJobsNear, opportunitiesFor, POSTER_ROLES, RECEIVER_ROLES, savedIds, savedJobs } from "@/server/jobs";
import { getTrades } from "@/server/lookups";
import { myQuotes } from "@/server/quotes";
import { createAlertAction, deleteAlertAction } from "./actions";
import { JobCard } from "./job-card";

export const metadata: Metadata = {
  title: "Jobs near you",
  description: "Building and finishing jobs posted by customers across Nigeria. Pros in the trade can send a quote.",
};

type View = "near" | "matched" | "saved" | "quotes" | "mine";
type Raw = Awaited<PageProps<"/jobs">["searchParams"]>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default function JobsPage(props: PageProps<"/jobs">) {
  return (
    <div className="container-page max-w-3xl py-6 sm:py-10">
      <Suspense fallback={<div className="h-72 animate-pulse border border-line bg-white" />}>
        <Jobs {...props} />
      </Suspense>
    </div>
  );
}

/** Open to visitors: everyone sees open jobs nearest first; members also get matches, saved jobs, quotes and posts. */
async function Jobs({ searchParams }: PageProps<"/jobs">) {
  const [raw, user] = await Promise.all([searchParams, getCurrentUser()]);
  const role = user?.role ?? null;
  const canPost = !role || POSTER_ROLES.includes(role); // visitors are sent to sign in first
  const pro = !!role && RECEIVER_ROLES.includes(role);
  const views: [View, string][] = [["near", "Near you"]];
  if (pro) views.unshift(["matched", "For you"]);
  if (role) views.push(["saved", "Saved"]);
  if (pro) views.push(["quotes", "My quotes"]);
  if (role && POSTER_ROLES.includes(role)) views.push(["mine", "Posted by me"]);
  const asked = views.find(([v]) => v === raw.view)?.[0];
  const view: View = asked ?? (pro ? "matched" : role === "CLIENT" ? "mine" : "near");
  const postHref = user ? "/jobs/new" : "/login?next=/jobs/new";

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold sm:text-2xl">Jobs</h1>
          <p className="mt-0.5 text-sm text-stone-500">Customers post what they need; pros in that trade send quotes.</p>
        </div>
        {canPost && <Link href={postHref} className="btn btn-sm"><Plus className="h-4 w-4" /> Post a job</Link>}
      </div>
      {views.length > 1 && (
        <div role="tablist" className="no-scrollbar -mx-4 mt-4 flex overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <div className="inline-flex border border-line bg-white p-0.5">
            {views.map(([v, label]) => (
              <Link key={v} role="tab" aria-selected={view === v} href={`/jobs?view=${v}`}
                className={cx("px-3.5 py-1.5 text-[13px] font-semibold whitespace-nowrap", view === v ? "bg-ink text-white" : "text-stone-500 hover:text-ink")}>
                {label}
              </Link>
            ))}
          </div>
        </div>
      )}
      {view === "near" ? <Near raw={raw} userId={user?.id ?? null} member={!!role} canPost={canPost} postHref={postHref} />
        : view === "saved" ? <Saved raw={raw} userId={user!.id} />
        : view === "quotes" ? <Quotes userId={user!.id} />
        : <Simple view={view} userId={user!.id} canPost={canPost} postHref={postHref} />}
    </>
  );
}

function Empty({ title, text, action }: { title: string; text: string; action?: React.ReactNode }) {
  return <div className="mt-5"><EmptyState icon={<BriefcaseBusiness className="h-6 w-6" />} title={title} action={action}>{text}</EmptyState></div>;
}

async function Near({ raw, userId, member, canPost, postHref }: { raw: Raw; userId: string | null; member: boolean; canPost: boolean; postHref: string }) {
  const filters = parseJobFilters(raw);
  const loc = parseLocation(raw);
  const [area, trades] = await Promise.all([jobsArea(loc, userId), getTrades()]);
  const { items, total } = await openJobsNear(area.point, filters, 40);
  const saved = await savedIds(userId, items.map((j) => j.id));
  return (
    <>
      <Filters filters={filters} trades={trades} raw={raw} hasArea={!!area.point} />
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
        <p className="inline-flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5" />
          {total} open job{total === 1 ? "" : "s"} · {area.label ? `nearest to ${area.label} first` : "newest first, across Nigeria"}
        </p>
        {member ? (
          <form action={createAlertAction}>
            {Object.entries(filtersToQuery(filters)).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
            {area.lgaId && <input type="hidden" name="lga" value={area.lgaId} />}
            <button className="inline-flex items-center gap-1 font-semibold text-brand-700 hover:underline"><BellPlus className="h-3.5 w-3.5" /> Alert me about new jobs like these</button>
          </form>
        ) : (
          <Link href="/login?next=/jobs" className="inline-flex items-center gap-1 font-semibold text-brand-700 hover:underline"><BellPlus className="h-3.5 w-3.5" /> Sign in to get job alerts</Link>
        )}
      </div>
      {items.length === 0 ? (
        <Empty title={hasFilters(filters) ? "No jobs match these filters" : "No open jobs yet"}
          text={hasFilters(filters) ? "Try fewer filters, or save an alert and we'll tell you when one is posted." : "Describe what you need and artisans and contractors nearby will send you quotes."}
          action={hasFilters(filters) ? <Link href="/jobs?view=near" className="btn-outline">Clear filters</Link> : canPost ? <Link href={postHref} className="btn">Post a job</Link> : undefined} />
      ) : (
        <div className="mt-3 divide-y divide-line border border-line bg-white">
          {items.map((j) => <JobCard key={j.id} job={j} saved={saved.has(j.id)} />)}
        </div>
      )}
    </>
  );
}

/** Search words, trade, distance, budget and age. A plain GET form, so it works without JavaScript. */
function Filters({ filters: f, trades, raw, hasArea }: { filters: JobFilters; trades: Awaited<ReturnType<typeof getTrades>>; raw: Raw; hasArea: boolean }) {
  const keep = ["lat", "lng", "lga"].flatMap((k) => (one(raw[k]) ? [[k, one(raw[k])!]] : []));
  const extra = [f.tradeId, f.radiusKm, f.minBudgetKobo, f.maxBudgetKobo, f.postedDays].filter((v) => v != null).length;
  return (
    <form className="mt-4 border border-line bg-white p-3" role="search" aria-label="Filter jobs">
      <input type="hidden" name="view" value="near" />
      {keep.map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <div className="flex gap-2">
        <input name="q" defaultValue={f.q ?? ""} placeholder="Search jobs: tiles, POP, wiring…" aria-label="Search jobs" className="field h-10 flex-1" />
        <button className="btn btn-sm h-10">Search</button>
      </div>
      <details className="mt-2" open={extra > 0}>
        <summary className="inline-flex cursor-pointer items-center gap-1.5 text-[13px] font-semibold text-stone-600">
          <SlidersHorizontal className="h-3.5 w-3.5" /> Filters{extra ? ` (${extra})` : ""}
        </summary>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
          <select name="trade" defaultValue={f.tradeId ?? ""} aria-label="Trade" className="field h-10 col-span-2 sm:col-span-1">
            <option value="">Any trade</option>
            {trades.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          <select name="radius" defaultValue={f.radiusKm ?? ""} aria-label="Distance" className="field h-10" disabled={!hasArea} title={hasArea ? undefined : "Set your area to filter by distance"}>
            <option value="">Any distance</option>
            {RADIUS_CHOICES.map((r) => <option key={r} value={r}>Within {r} km</option>)}
          </select>
          <select name="posted" defaultValue={f.postedDays ?? ""} aria-label="Posted" className="field h-10">
            <option value="">Any time</option>
            {POSTED_CHOICES.map((d) => <option key={d} value={d}>{d === 1 ? "Last 24 hours" : `Last ${d} days`}</option>)}
          </select>
          <input name="min" inputMode="numeric" defaultValue={f.minBudgetKobo != null ? f.minBudgetKobo / 100 : ""} placeholder="Min ₦" aria-label="Minimum budget in naira" className="field h-10" />
          <input name="max" inputMode="numeric" defaultValue={f.maxBudgetKobo != null ? f.maxBudgetKobo / 100 : ""} placeholder="Max ₦" aria-label="Maximum budget in naira" className="field h-10" />
        </div>
        <div className="mt-2 flex items-center gap-3 text-[13px]">
          <button className="btn-outline btn-sm">Apply</button>
          {hasFilters(f) && <Link href="/jobs?view=near" className="font-semibold text-stone-500 hover:text-ink">Clear all</Link>}
        </div>
      </details>
    </form>
  );
}

async function Saved({ raw, userId }: { raw: Raw; userId: string }) {
  const [rows, alerts, error] = await Promise.all([savedJobs(userId), listAlerts(userId), flashError(one(raw.error))]);
  return (
    <>
      {one(raw.alert) === "1" && <p role="status" className="mt-4 border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">Alert saved. We&apos;ll tell you when a matching job is posted.</p>}
      {error && <p role="alert" className="mt-4 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      <section className="mt-5" aria-labelledby="alerts-title">
        <h2 id="alerts-title" className="flex items-center gap-1.5 text-sm font-bold"><BellRing className="h-4 w-4 text-brand-600" /> Job alerts</h2>
        {alerts.length === 0 ? (
          <p className="mt-2 text-sm text-stone-500">No alerts yet. On <Link href="/jobs?view=near" className="font-semibold text-brand-700 hover:underline">Near you</Link>, filter the list and tap “Alert me”.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line border border-line bg-white">
            {alerts.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                <span className="min-w-0">{alertLabel(a)}</span>
                <form action={deleteAlertAction}>
                  <input type="hidden" name="alertId" value={a.id} />
                  <button aria-label={`Delete alert: ${alertLabel(a)}`} className="flex h-9 w-9 items-center justify-center text-stone-400 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>
      <h2 className="mt-6 text-sm font-bold">Saved jobs</h2>
      {rows.length === 0
        ? <Empty title="No saved jobs" text="Tap Save on a job to keep it here." />
        : <div className="mt-2 divide-y divide-line border border-line bg-white">{rows.map((j) => <JobCard key={j.id} job={j} saved />)}</div>}
    </>
  );
}

const QUOTE_TONE: Record<QuoteStatus, string> = {
  SENT: "text-stone-600", VIEWED: "text-brand-700", SHORTLISTED: "text-brand-700", DECLINED: "text-stone-500", ACCEPTED: "text-emerald-700", WITHDRAWN: "text-stone-400",
};

async function Quotes({ userId }: { userId: string }) {
  const rows = await myQuotes(userId);
  if (!rows.length) return <Empty title="You haven't sent a quote" text="Open a job in your trade and send your price. The customer compares quotes and hires one." />;
  return (
    <ul className="mt-5 divide-y divide-line border border-line bg-white">
      {rows.map((q) => (
        <li key={q.id}>
          <Link href={q.bookingId ? `/bookings/${q.bookingId}` : `/jobs/${q.job.id}`} className="block px-4 py-3.5 transition hover:bg-sand/60">
            <div className="flex items-center justify-between gap-3">
              <span className="badge-brand">{q.job.trade.name}</span>
              <span className={cx("text-xs font-semibold", QUOTE_TONE[q.status])}>{QUOTE_STATUS_LABEL[q.status]}</span>
            </div>
            <p className="mt-1.5 truncate text-sm font-semibold">{q.job.title}</p>
            <p className="mt-0.5 text-xs text-stone-500">{q.job.lga.name}, {q.job.state.name} · your price <span className="font-semibold text-ink">{formatKobo(q.priceKobo)}</span> · start {q.startDate.toISOString().slice(0, 10)}</p>
          </Link>
        </li>
      ))}
    </ul>
  );
}

async function Simple({ view, userId, canPost, postHref }: { view: "matched" | "mine"; userId: string; canPost: boolean; postHref: string }) {
  const rows = view === "matched" ? await opportunitiesFor(userId) : await myJobs(userId);
  const saved = await savedIds(userId, rows.map((j) => j.id));
  if (!rows.length) {
    return view === "matched"
      ? <Empty title="No jobs in your trade near you right now" text="When a customer near you posts a job in your trade, you'll get a notification and it shows here." />
      : <Empty title="You haven't posted a job" text="Describe what you need and artisans and contractors nearby will send you quotes." action={canPost ? <Link href={postHref} className="btn">Post a job</Link> : undefined} />;
  }
  return (
    <div className="mt-4 divide-y divide-line border border-line bg-white">
      {rows.map((j) => <JobCard key={j.id} job={j} mine={view === "mine"} saved={saved.has(j.id)} />)}
    </div>
  );
}
