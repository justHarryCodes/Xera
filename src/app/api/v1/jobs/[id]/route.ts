import type { CreateJobBody, JobDetail } from "@/lib/api/v1-types";
import { jobItem, quoteForPoster, quoteItem } from "@/server/api/job-item";
import { parseJobBody } from "@/server/api/job-body";
import { ApiError, handler, jsonBody, ok, preflight, requireMember, url } from "@/server/api/v1";
import { getCurrentUser } from "@/server/auth/dal";
import { hasReported } from "@/server/job-reports";
import { getJob, hiddenJob, isSaved, JobError, posterStats, RECEIVER_ROLES, savedIds, similarJobs, updateJob } from "@/server/jobs";
import { markQuotesViewed, myQuoteOn, quotesForJob } from "@/server/quotes";

export const OPTIONS = preflight;

/** One job, public. Who posted it, and the quotes, are only for signed-in members (quotes: the poster). */
export const GET = handler<{ id: string }>(async (_req, { params }) => {
  const { id } = await params;
  const [job, user] = await Promise.all([getJob(id), getCurrentUser()]);
  if (!job || hiddenJob(job, user?.id)) throw new ApiError(404, "NOT_FOUND", "This job isn't here any more.");
  const member = user?.role ? user : null;
  const mine = job.clientId === user?.id;
  const pro = !!member && RECEIVER_ROLES.includes(member.role!) && !mine;
  if (mine) await markQuotesViewed(job.id);
  const [stats, saved, reported, myQuote, quotes, similar] = await Promise.all([
    member ? posterStats(job.clientId) : null,
    member ? isSaved(member.id, job.id) : false,
    member && !mine ? hasReported(member.id, job.id) : false,
    pro ? myQuoteOn(member!.id, job.id) : null,
    mine ? quotesForJob(job.id) : null,
    similarJobs(job),
  ]);
  const similarSaved = await savedIds(member?.id, similar.map((s) => s.id));
  return ok<JobDetail>({
    ...jobItem({ ...job, km: null }, { mine, saved: saved ? new Set([job.id]) : undefined }),
    poster: member ? job.client.contractorProfile?.companyName ?? job.client.fullName ?? "Customer" : null,
    posterId: member ? job.clientId : null,
    posterAvatarUrl: member ? url(job.client.avatarKey) : null,
    stats: stats && { ...stats, memberSince: stats.memberSince?.toISOString() ?? null },
    mine, canQuote: pro && job.status === "OPEN", reported, myQuote: myQuote && quoteItem(myQuote),
    quotes: quotes?.map(quoteForPoster) ?? null,
    similar: similar.map((s) => jobItem(s, { saved: similarSaved })),
    edit: mine ? {
      tradeId: job.tradeId, title: job.title, details: job.details, stateId: job.stateId, lgaId: job.lgaId,
      budgetNaira: job.budgetKobo != null ? job.budgetKobo / 100 : undefined, start: job.start, materials: job.materials, siteVisit: job.siteVisit, photoKeys: job.photoKeys,
    } : null,
  });
});

/** Edit my open job post. Body: CreateJobBody (the whole post). */
export const PATCH = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireMember();
  const input = parseJobBody((await jsonBody(req)) as Partial<CreateJobBody>);
  try {
    await updateJob(user.id, (await params).id, input);
    return ok({ id: (await params).id });
  } catch (e) {
    if (e instanceof JobError) throw new ApiError(400, "CANNOT_EDIT", e.message);
    throw e;
  }
});
