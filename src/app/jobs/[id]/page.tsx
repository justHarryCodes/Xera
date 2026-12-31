import { flashError } from "@/server/http";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  ArrowLeft, Banknote, BadgeCheck, Bookmark, CalendarClock, CircleCheck, Eye, Hammer, MapPin, MessageSquare, MessageSquareQuote, Package, Pencil, RotateCcw, Star,
} from "lucide-react";
import { startConversation } from "@/app/messages/actions";
import { Avatar, Fact, cx } from "@/components/ui";
import { canResendQuote, MATERIALS_LABEL, QUOTE_STATUS_LABEL, START_LABEL } from "@/lib/jobs";
import { shortTime } from "@/lib/format";
import { formatKobo } from "@/lib/money";
import { getCurrentUser } from "@/server/auth/dal";
import { env } from "@/server/env";
import { hasReported } from "@/server/job-reports";
import { getJob, hiddenJob, isSaved, posterStats, RECEIVER_ROLES, similarJobs } from "@/server/jobs";
import { markQuotesViewed, myQuoteOn, quotesForJob } from "@/server/quotes";
import { publicUrl } from "@/server/storage/r2";
import { closeJobAction, quoteActionForm, repostJobAction, toggleSaveAction } from "../actions";
import { JobCard, quotesLabel } from "../job-card";
import { QuoteForm, ReportJob, ShareJob } from "./job-client";

/** Public preview (WhatsApp, search). Never names the poster. */
export async function generateMetadata({ params }: PageProps<"/jobs/[id]">): Promise<Metadata> {
  const job = await getJob((await params).id);
  if (!job || hiddenJob(job, null)) return { title: "Job" };
  const budget = job.budgetKobo != null ? ` · budget ${formatKobo(job.budgetKobo)}` : "";
  const description = `${job.trade.name} in ${job.lga.name}, ${job.state.name}${budget}. ${job.details.slice(0, 140)}`;
  return {
    title: job.title, description,
    openGraph: { title: job.title, description, images: job.photoKeys[0] ? [publicUrl(job.photoKeys[0])] : undefined },
  };
}

export default function JobPage(props: PageProps<"/jobs/[id]">) {
  return (
    <div className="container-page max-w-3xl py-6 sm:py-10">
      <Link href="/jobs" className="group inline-flex items-center gap-1.5 text-sm font-medium text-stone-500 hover:text-ink">
        <ArrowLeft className="h-4 w-4 transition group-hover:-translate-x-0.5" /> Jobs
      </Link>
      <Suspense fallback={<div className="mt-4 h-80 animate-pulse border border-line bg-white" />}>
        <Job {...props} />
      </Suspense>
    </div>
  );
}

const STATUS_LINE = { OPEN: ["Open", "text-emerald-700"], CLOSED: ["Closed", "text-stone-500"], HIRED: ["Hired", "text-brand-700"], REMOVED: ["Taken down", "text-red-700"] } as const;
const monthYear = (d: Date) => d.toLocaleDateString("en-NG", { month: "short", year: "numeric", timeZone: "Africa/Lagos" });
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

async function Job({ params, searchParams }: PageProps<"/jobs/[id]">) {
  const [{ id }, raw, user] = await Promise.all([params, searchParams, getCurrentUser()]);
  const error = await flashError(one(raw.error));
  const job = await getJob(id);
  const mine = !!user && job?.clientId === user.id;
  if (!job || hiddenJob(job, user?.id)) notFound();
  const member = user?.role ? user : null;
  const pro = !!member && RECEIVER_ROLES.includes(member.role!) && !mine;
  if (mine) await markQuotesViewed(job.id);
  const [stats, saved, reported, myQuote, quotes, similar] = await Promise.all([
    member && !mine ? posterStats(job.clientId) : null,
    member ? isSaved(member.id, job.id) : false,
    member && !mine ? hasReported(member.id, job.id) : false,
    pro ? myQuoteOn(member!.id, job.id) : null,
    mine ? quotesForJob(job.id) : null,
    similarJobs(job),
  ]);
  // Visitors don't see who posted it; they sign in to reply.
  const poster = member ? job.client.contractorProfile?.companyName ?? job.client.fullName ?? "Customer" : `A customer in ${job.lga.name}`;
  const open = job.status === "OPEN";
  const [statusText, statusTone] = STATUS_LINE[job.status];
  const url = `${env().APP_URL}/jobs/${job.id}`;
  const signIn = `/login?next=/jobs/${job.id}`;

  return (
    <>
      {mine && one(raw.posted) === "1" && <Flash>Job posted. Pros who do this work near you are being alerted.</Flash>}
      {mine && one(raw.edited) === "1" && <Flash>Changes saved.</Flash>}
      {error && <p role="alert" className="mt-4 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      <article className="mt-4 border border-line bg-white p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="badge-brand">{job.trade.name}</span>
          <span className={cx("text-xs font-semibold", statusTone)}>
            {statusText} · posted {shortTime(job.createdAt)}{open && ` · closes ${job.expiresAt.toLocaleDateString("en-NG", { day: "numeric", month: "short", timeZone: "Africa/Lagos" })}`}
          </span>
        </div>
        <h1 className="font-display mt-2 text-xl font-bold sm:text-2xl">{job.title}</h1>
        <div className="mt-3 grid gap-x-5 gap-y-2 text-sm text-stone-700 sm:grid-cols-2">
          <Fact icon={MapPin}>{job.lga.name}, {job.state.name}</Fact>
          <Fact icon={Banknote}>{job.budgetKobo != null ? `Budget ${formatKobo(job.budgetKobo)}` : "No budget given"}</Fact>
          <Fact icon={CalendarClock}>Start: {START_LABEL[job.start]}</Fact>
          <Fact icon={Package}>{MATERIALS_LABEL[job.materials]}</Fact>
          {job.siteVisit && <Fact icon={Eye}>Site visit before quoting</Fact>}
          <Fact icon={MessageSquareQuote}>{quotesLabel(job._count.quotes)}</Fact>
        </div>
        <p className="mt-4 text-sm leading-relaxed whitespace-pre-line text-stone-700">{job.details}</p>

        {job.photoKeys.length > 0 && (
          <ul className="mt-4 grid grid-cols-3 gap-1.5 sm:grid-cols-4" aria-label="Photos of the site">
            {job.photoKeys.map((k, i) => (
              <li key={k}>
                <a href={publicUrl(k)} target="_blank" rel="noopener noreferrer" className="block aspect-square overflow-hidden border border-line bg-sand">
                  {/* eslint-disable-next-line @next/next/no-img-element -- served from the storage CDN */}
                  <img src={publicUrl(k)} alt={`Site photo ${i + 1} of ${job.photoKeys.length}`} className="h-full w-full object-cover" loading="lazy" />
                </a>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {member ? (
            <form action={toggleSaveAction}>
              <input type="hidden" name="jobId" value={job.id} />
              <input type="hidden" name="save" value={saved ? "0" : "1"} />
              <button aria-pressed={saved} className="btn-outline btn-sm"><Bookmark className={cx("h-4 w-4", saved && "fill-brand-600 text-brand-600")} /> {saved ? "Saved" : "Save"}</button>
            </form>
          ) : (
            <Link href={signIn} className="btn-outline btn-sm"><Bookmark className="h-4 w-4" /> Save</Link>
          )}
          {job.status !== "REMOVED" && <ShareJob url={url} title={job.title} />}
          {mine && open && <Link href={`/jobs/${job.id}/edit`} className="btn-outline btn-sm"><Pencil className="h-4 w-4" /> Edit</Link>}
          {mine && open && (
            <form action={closeJobAction}>
              <input type="hidden" name="jobId" value={job.id} />
              <button className="btn-outline btn-sm">Close job</button>
            </form>
          )}
          {mine && !open && job.status !== "REMOVED" && (
            <form action={repostJobAction}>
              <input type="hidden" name="jobId" value={job.id} />
              <button className="btn btn-sm"><RotateCcw className="h-4 w-4" /> Repost</button>
            </form>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-start justify-between gap-3 border-t border-line pt-4">
          <div className="flex items-start gap-3">
            <Avatar name={member ? poster : "Customer"} src={member && job.client.avatarKey ? publicUrl(job.client.avatarKey) : null} size="sm" />
            <div className="text-sm">
              <p className="text-xs text-stone-500">Posted by</p>
              <p className="font-semibold">{mine ? "You" : poster}</p>
              {stats && (
                <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-stone-500" aria-label="About the poster">
                  {stats.memberSince && <li>On Xera since {monthYear(stats.memberSince)}</li>}
                  {stats.emailVerified && <li className="inline-flex items-center gap-1 text-emerald-700"><BadgeCheck className="h-3.5 w-3.5" /> Email verified</li>}
                  <li>{stats.jobsPosted} job{stats.jobsPosted === 1 ? "" : "s"} posted</li>
                  <li>{stats.hires} hire{stats.hires === 1 ? "" : "s"} on Xera</li>
                  {stats.completedBookings > 0 && <li>{stats.completedBookings} completed booking{stats.completedBookings === 1 ? "" : "s"}</li>}
                </ul>
              )}
            </div>
          </div>
          {!mine && open && (member ? (
            <form action={startConversation}>
              <input type="hidden" name="recipientId" value={job.clientId} />
              <button className="btn-outline btn-sm"><MessageSquare className="h-4 w-4" /> Message {poster.split(" ")[0]}</button>
            </form>
          ) : (
            <Link href={signIn} className="btn btn-sm"><MessageSquare className="h-4 w-4" /> Sign in to quote or reply</Link>
          ))}
          {mine && open && <span className="text-xs text-stone-500">{job.notified} pros alerted</span>}
        </div>
        {member && !mine && job.status !== "REMOVED" && <div className="mt-3"><ReportJob jobId={job.id} reported={reported} /></div>}
      </article>

      {pro && <ProQuote jobId={job.id} open={open} quote={myQuote} budgetKobo={job.budgetKobo} />}
      {quotes && <PosterQuotes jobId={job.id} open={open} quotes={quotes} />}

      {similar.length > 0 && (
        <section className="mt-8" aria-labelledby="similar-title">
          <h2 id="similar-title" className="font-display text-lg font-bold">Similar jobs nearby</h2>
          <div className="mt-3 divide-y divide-line border border-line bg-white">{similar.map((j) => <JobCard key={j.id} job={j} />)}</div>
        </section>
      )}
    </>
  );
}

function Flash({ children }: { children: React.ReactNode }) {
  return <p role="status" className="mt-4 flex items-center gap-2 border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><CircleCheck className="h-4 w-4 shrink-0" /> {children}</p>;
}

function ProQuote({ jobId, open, quote, budgetKobo }: { jobId: string; open: boolean; quote: Awaited<ReturnType<typeof myQuoteOn>>; budgetKobo: number | null }) {
  const editable = open && canResendQuote(quote?.status ?? null);
  return (
    <section id="quote" className="mt-5 border border-line bg-white p-4 sm:p-6" aria-labelledby="quote-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="quote-title" className="font-display text-lg font-bold">{quote && quote.status !== "WITHDRAWN" ? "Your quote" : "Send a quote"}</h2>
        {quote && <span className="text-xs font-semibold text-brand-700">{QUOTE_STATUS_LABEL[quote.status]}</span>}
      </div>
      {quote?.status === "ACCEPTED" && quote.bookingId && (
        <p className="mt-2 text-sm">You&apos;re hired for {formatKobo(quote.priceKobo)}. <Link href={`/bookings/${quote.bookingId}`} className="font-semibold text-brand-700 hover:underline">Open the booking</Link></p>
      )}
      {quote?.status === "DECLINED" && <p className="mt-2 text-sm text-stone-600">The customer went with someone else this time. Your quote was {formatKobo(quote.priceKobo)}.</p>}
      {!open && !quote && <p className="mt-2 text-sm text-stone-600">This job is closed to new quotes.</p>}
      {editable && (
        <div className="mt-3">
          <QuoteForm jobId={jobId} budgetHint={budgetKobo != null ? `Customer's budget ${formatKobo(budgetKobo)}` : null}
            existing={quote && quote.status !== "WITHDRAWN" ? { priceNaira: quote.priceKobo / 100, startDate: quote.startDate.toISOString().slice(0, 10), note: quote.note } : null} />
          {quote && quote.status !== "WITHDRAWN" && (
            <form action={quoteActionForm} className="mt-3">
              <input type="hidden" name="quoteId" value={quote.id} />
              <input type="hidden" name="jobId" value={jobId} />
              <input type="hidden" name="action" value="withdraw" />
              <button className="text-xs font-semibold text-stone-500 hover:text-red-700">Withdraw my quote</button>
            </form>
          )}
        </div>
      )}
    </section>
  );
}

function QuoteButton({ quoteId, jobId, action, label, primary }: { quoteId: string; jobId: string; action: "shortlist" | "decline" | "accept"; label: string; primary?: boolean }) {
  return (
    <form action={quoteActionForm}>
      <input type="hidden" name="quoteId" value={quoteId} />
      <input type="hidden" name="jobId" value={jobId} />
      <input type="hidden" name="action" value={action} />
      <button className={primary ? "btn btn-sm" : "btn-outline btn-sm"}>{label}</button>
    </form>
  );
}

function PosterQuotes({ jobId, open, quotes }: { jobId: string; open: boolean; quotes: Awaited<ReturnType<typeof quotesForJob>> }) {
  return (
    <section id="quotes" className="mt-5" aria-labelledby="quotes-title">
      <h2 id="quotes-title" className="font-display text-lg font-bold">Quotes ({quotes.length})</h2>
      {quotes.length === 0 ? (
        <p className="mt-2 border border-dashed border-line p-5 text-sm text-stone-500">No quotes yet. Pros who do this work near you have been alerted; quotes usually arrive within a day.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {quotes.map((q) => {
            const pending = q.status === "SENT" || q.status === "VIEWED" || q.status === "SHORTLISTED";
            return (
              <li key={q.id} className={cx("border bg-white p-4", q.status === "ACCEPTED" ? "border-emerald-300" : q.status === "SHORTLISTED" ? "border-brand-300" : "border-line", q.status === "DECLINED" && "opacity-60")}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Avatar name={q.pro.name} src={q.pro.avatarKey ? publicUrl(q.pro.avatarKey) : null} size="sm" />
                    <div className="text-sm">
                      <p className="flex items-center gap-1 font-semibold">
                        {q.pro.profileHref ? <Link href={q.pro.profileHref} className="hover:underline">{q.pro.name}</Link> : q.pro.name}
                        {q.pro.verified && <BadgeCheck className="h-4 w-4 text-brand-600" aria-label="Verified" />}
                      </p>
                      <p className="flex flex-wrap items-center gap-x-2 text-xs text-stone-500">
                        <span className="inline-flex items-center gap-1"><Hammer className="h-3 w-3" /> {q.pro.subtitle}</span>
                        {q.pro.years != null && <span>{q.pro.years} yrs</span>}
                        {q.pro.rating != null && q.pro.reviews > 0 && <span className="inline-flex items-center gap-0.5"><Star className="h-3 w-3 fill-accent-500 text-accent-500" /> {q.pro.rating.toFixed(1)} ({q.pro.reviews})</span>}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-bold">{formatKobo(q.priceKobo)}</p>
                    <p className="text-xs text-stone-500">Can start {q.startDate.toISOString().slice(0, 10)}</p>
                  </div>
                </div>
                <p className="mt-2 text-sm whitespace-pre-line text-stone-700">{q.note}</p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="mr-auto text-xs font-semibold text-stone-500">{QUOTE_STATUS_LABEL[q.status === "VIEWED" ? "SENT" : q.status]}</span>
                  {q.status === "ACCEPTED" && q.bookingId && <Link href={`/bookings/${q.bookingId}`} className="btn btn-sm">Open booking</Link>}
                  {pending && open && (
                    <>
                      {q.status !== "SHORTLISTED" && <QuoteButton quoteId={q.id} jobId={jobId} action="shortlist" label="Shortlist" />}
                      <QuoteButton quoteId={q.id} jobId={jobId} action="decline" label="Decline" />
                      {/* Hiring books the pro and closes the job, so it asks once more (law: confirm what can't be undone). */}
                      <details className="relative">
                        <summary className="btn btn-sm cursor-pointer list-none">Hire</summary>
                        <div className="absolute right-0 z-10 mt-1 w-64 border border-line bg-white p-3 text-sm shadow-lg">
                          <p>Hire {q.pro.name} for {formatKobo(q.priceKobo)}? This books them, closes the job and tells the other pros.</p>
                          <div className="mt-2"><QuoteButton quoteId={q.id} jobId={jobId} action="accept" label="Yes, hire" primary /></div>
                        </div>
                      </details>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
