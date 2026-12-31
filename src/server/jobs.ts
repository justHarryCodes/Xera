import "server-only";
import type { Role } from "@/generated/prisma/enums";
import { Prisma } from "@/generated/prisma/client";
import type { JobInput } from "@/lib/validation/engagement";
import { formatKobo } from "@/lib/money";
import { prisma } from "./db/prisma";
import { isOwnJobPhoto, JOB_TTL_DAYS, PENDING_QUOTES, type JobFilters } from "@/lib/jobs";
import type { SearchLocation } from "@/lib/search-params";
import { getAllTrades, resolveArea, withDescendants } from "./lookups";
import { notifyMany } from "./notifications";
import { allow } from "./redis";

export class JobError extends Error {}

/** Search words are matched literally: a typed % or _ is not a wildcard. */
const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => "\\" + c);

export const POSTER_ROLES: Role[] = ["CLIENT", "CONTRACTOR"];
export const RECEIVER_ROLES: Role[] = ["ARTISAN", "CONTRACTOR"];
/** Artisans without a map location get jobs from their whole state; others within their radius (at least this). */
const MIN_RADIUS_KM = 10;

/** The trade and every trade under it, so "Electrical" reaches "Electrical installation" too. */
async function tradeFamily(tradeId: number) {
  return withDescendants(await getAllTrades(), tradeId);
}

/**
 * Pros who should hear about a job: available artisans with the trade as their
 * main trade or a skill, whose service area covers the job's LGA; and
 * contractors offering the trade in that state.
 */
async function matchingPros(job: { tradeId: number; stateId: number; lgaId: number; clientId: string }) {
  const ids = await tradeFamily(job.tradeId);
  const rows = await prisma().$queryRaw<{ userId: string }[]>`
    WITH spot AS (SELECT ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography AS g FROM lgas WHERE id = ${job.lgaId})
    SELECT a."userId" FROM artisan_profiles a
      JOIN users u ON u.id = a."userId" AND u.status = 'ACTIVE', spot
      WHERE a."isAvailable" AND u.id <> ${job.clientId}
        AND (a."primaryTradeId" = ANY(${ids}::int[])
             OR EXISTS (SELECT 1 FROM "_ArtisanSkills" sk WHERE sk."A" = a.id AND sk."B" = ANY(${ids}::int[])))
        AND (CASE WHEN a.location IS NULL THEN u."stateId" = ${job.stateId}
                  ELSE ST_DWithin(a.location, spot.g, GREATEST(a."serviceRadiusKm", ${MIN_RADIUS_KM}) * 1000) END)
    UNION
    SELECT c."userId" FROM contractor_profiles c
      JOIN users u ON u.id = c."userId" AND u.status = 'ACTIVE'
      WHERE u.id <> ${job.clientId}
        AND ${job.stateId} = ANY(c."serviceStateIds")
        AND EXISTS (SELECT 1 FROM "_ContractorTrades" ct WHERE ct."A" = c.id AND ct."B" = ANY(${ids}::int[]))
    LIMIT 300`;
  return rows.map((r) => r.userId);
}

/** Check trade, LGA and photos for a new or edited post. */
async function checkJobInput(clientId: string, input: JobInput, existingPhotos: string[] = []) {
  const [trade, lga] = await Promise.all([
    prisma().trade.findUnique({ where: { id: input.tradeId }, select: { name: true } }),
    prisma().lga.findFirst({ where: { id: input.lgaId, stateId: input.stateId }, select: { name: true } }),
  ]);
  if (!trade) throw new JobError("Choose the kind of work.");
  if (!lga) throw new JobError("That LGA isn't in the chosen state.");
  if (!input.photoKeys.every((k) => isOwnJobPhoto(k, clientId, existingPhotos))) throw new JobError("One of the photos couldn't be used. Upload it again.");
  return { tradeName: trade.name, lgaName: lga.name };
}

const jobData = (input: JobInput) => ({
  tradeId: input.tradeId, title: input.title, details: input.details, stateId: input.stateId, lgaId: input.lgaId,
  budgetKobo: input.budgetNaira != null ? input.budgetNaira * 100 : null,
  start: input.start, materials: input.materials, siteVisit: input.siteVisit, photoKeys: [...new Set(input.photoKeys)],
});
const expiry = () => new Date(Date.now() + JOB_TTL_DAYS * 86_400_000);

export async function createJob(clientId: string, role: Role, input: JobInput, repostOfId: string | null = null) {
  if (!POSTER_ROLES.includes(role)) throw new JobError("Only customers and contractors can post jobs.");
  const names = await checkJobInput(clientId, input);
  if (!(await allow(`job:${clientId}`, 5, 86_400))) throw new JobError("You can post up to 5 jobs a day.");
  const job = await prisma().jobPost.create({
    data: { clientId, ...jobData(input), repostOfId, expiresAt: expiry() },
    select: { id: true, title: true, tradeId: true, stateId: true, lgaId: true, clientId: true, budgetKobo: true },
  });
  return { job, ...names };
}

/** The poster fixes their open post. Pros who already quoted see the new text on the job page. */
export async function updateJob(clientId: string, id: string, input: JobInput) {
  const job = await prisma().jobPost.findUnique({ where: { id }, select: { clientId: true, status: true, photoKeys: true } });
  if (!job || job.clientId !== clientId) throw new JobError("You can only edit your own job posts.");
  if (job.status !== "OPEN") throw new JobError("This job is closed. Repost it to change it.");
  await checkJobInput(clientId, input, job.photoKeys);
  const changed = await prisma().jobPost.updateMany({ where: { id, clientId, status: "OPEN" }, data: jobData(input) });
  if (!changed.count) throw new JobError("This job just closed. Repost it to change it.");
}

/** A closed, expired or filled post goes up again as a new post (new quotes, new alerts). */
export async function repostJob(clientId: string, role: Role, id: string) {
  const old = await prisma().jobPost.findUnique({ where: { id } });
  if (!old || old.clientId !== clientId) throw new JobError("You can only repost your own job posts.");
  if (old.status === "OPEN") throw new JobError("This job is still open.");
  if (old.status === "REMOVED") throw new JobError("This job was taken down after a report, so it can't be reposted.");
  return createJob(clientId, role, {
    tradeId: old.tradeId, title: old.title, details: old.details, stateId: old.stateId, lgaId: old.lgaId,
    budgetNaira: old.budgetKobo != null ? old.budgetKobo / 100 : null, start: old.start, materials: old.materials,
    siteVisit: old.siteVisit, photoKeys: old.photoKeys,
  }, old.id);
}

/**
 * Close open posts past their date and tell each poster (they can repost). Runs lazily from the
 * job lists, at most every few minutes, so no scheduler is needed.
 */
export async function expireJobs(force = false) {
  if (!force && !(await allow("jobs:expire", 1, 300))) return 0;
  const rows = await prisma().$queryRaw<{ id: string; clientId: string; title: string }[]>`
    UPDATE job_posts SET status = 'CLOSED', "closedAt" = now()
    WHERE status = 'OPEN' AND "expiresAt" <= now()
    RETURNING id, "clientId", title`;
  if (!rows.length) return 0;
  // Pros still waiting on an expired post hear it closed, like when the poster closes it.
  const ids = rows.map((r) => r.id);
  const waiting = await prisma().jobQuote.findMany({ where: { jobId: { in: ids }, status: { in: PENDING_QUOTES } }, select: { id: true, proId: true, jobId: true } });
  await prisma().jobQuote.updateMany({ where: { id: { in: waiting.map((q) => q.id) } }, data: { status: "DECLINED", decidedAt: new Date() } });
  const titles = new Map(rows.map((r) => [r.id, r.title]));
  await notifyMany(waiting.map((q) => ({
    userId: q.proId, kind: "QUOTE" as const, title: "A job you quoted on has closed",
    body: `“${titles.get(q.jobId)}” closed without the customer choosing a quote.`, href: `/jobs/${q.jobId}`, dedupeKey: `quote:${q.id}`,
  })));
  await notifyMany(rows.map((j) => ({
    userId: j.clientId, kind: "QUOTE" as const, title: "Your job post has closed",
    body: `“${j.title}” was open for ${JOB_TTL_DAYS} days. Repost it if you still need someone.`,
    href: `/jobs/${j.id}`, dedupeKey: `job-expired:${j.id}`,
  })));
  return rows.length;
}

/** Members with a saved job alert this post matches (search words, trade, budget, distance). */
async function matchingAlerts(job: { id: string; tradeId: number; lgaId: number; clientId: string; budgetKobo: number | null; title: string; details: string }) {
  const rows = await prisma().$queryRaw<{ userId: string }[]>`
    WITH spot AS (SELECT ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography AS g FROM lgas WHERE id = ${job.lgaId})
    SELECT DISTINCT a."userId" FROM job_alerts a
      JOIN users u ON u.id = a."userId" AND u.status = 'ACTIVE'
      LEFT JOIN lgas l ON l.id = a."lgaId", spot
      WHERE a."userId" <> ${job.clientId}
        AND (a."tradeId" IS NULL OR EXISTS (
          WITH RECURSIVE fam AS (SELECT a."tradeId" AS id UNION SELECT t.id FROM trades t JOIN fam ON t."parentId" = fam.id)
          SELECT 1 FROM fam WHERE fam.id = ${job.tradeId}))
        AND (a."minBudgetKobo" IS NULL OR ${job.budgetKobo}::int >= a."minBudgetKobo")
        AND (a.q IS NULL OR strpos(lower(${job.title + " " + job.details} || ' ' || (SELECT name FROM trades WHERE id = ${job.tradeId})), lower(a.q)) > 0)
        AND (a."lgaId" IS NULL OR ST_DWithin(ST_SetSRID(ST_MakePoint(l.lng, l.lat), 4326)::geography, spot.g, a."radiusKm" * 1000))
    LIMIT 500`;
  return rows.map((r) => r.userId);
}

/** Alert matching pros, then members whose saved alerts match. Run after the response (it can reach hundreds). */
export async function announceJob(jobId: string) {
  const job = await prisma().jobPost.findUnique({
    where: { id: jobId },
    select: { id: true, title: true, details: true, tradeId: true, stateId: true, lgaId: true, clientId: true, budgetKobo: true,
      trade: { select: { name: true } }, lga: { select: { name: true } } },
  });
  if (!job) return;
  const pros = await matchingPros(job);
  const told = new Set(pros);
  const watchers = (await matchingAlerts(job)).filter((id) => !told.has(id));
  const budget = job.budgetKobo != null ? ` · budget ${formatKobo(job.budgetKobo)}` : "";
  const note = (userId: string, saved: boolean) => ({
    userId,
    kind: "OPPORTUNITY" as const,
    title: saved ? `New job matching your alert: ${job.title}` : `New ${job.trade.name.toLowerCase()} job in ${job.lga.name}`,
    body: saved ? `${job.trade.name} in ${job.lga.name}${budget}` : `${job.title}${budget}`,
    href: `/jobs/${job.id}`,
    dedupeKey: `job:${job.id}`,
    email: {
      subject: `New job near you: ${job.title}`,
      label: "View job",
      lines: [`A customer in ${job.lga.name} needs ${job.trade.name.toLowerCase()}: “${job.title}”${budget}.`, "Send them a quote on Xera if you can take it."],
    },
  });
  await notifyMany([...pros.map((u) => note(u, false)), ...watchers.map((u) => note(u, true))]);
  await prisma().jobPost.update({ where: { id: job.id }, data: { notified: pros.length + watchers.length } });
}

/** Quotes that count: everything except ones the pro took back. */
const liveQuotes = { where: { status: { not: "WITHDRAWN" as const } } };

const jobSelect = {
  id: true, title: true, details: true, status: true, budgetKobo: true, createdAt: true, updatedAt: true, closedAt: true, expiresAt: true,
  notified: true, clientId: true, tradeId: true, stateId: true, lgaId: true, start: true, materials: true, siteVisit: true, photoKeys: true, repostOfId: true,
  trade: { select: { name: true } }, lga: { select: { name: true } }, state: { select: { name: true } },
  client: { select: { fullName: true, avatarKey: true, status: true, contractorProfile: { select: { companyName: true } } } },
  _count: { select: { quotes: liveQuotes } },
} satisfies Prisma.JobPostSelect;

export type JobRow = Prisma.JobPostGetPayload<{ select: typeof jobSelect }>;

async function rowsInOrder(ids: { id: string; km?: number | null }[]) {
  if (!ids.length) return [];
  const rows = new Map((await prisma().jobPost.findMany({ where: { id: { in: ids.map((r) => r.id) } }, select: jobSelect })).map((r) => [r.id, r]));
  return ids.flatMap((r) => { const j = rows.get(r.id); return j ? [{ ...j, km: r.km == null ? null : Number(r.km) }] : []; });
}

/** Open, not past its date, and posted by an account that's still active (suspended posters' jobs vanish). */
const OPEN_NOW = Prisma.sql`j.status = 'OPEN' AND j."expiresAt" > now()
  AND EXISTS (SELECT 1 FROM users pu WHERE pu.id = j."clientId" AND pu.status = 'ACTIVE')`;

/** Open jobs a pro would have been alerted about (same matching rules, run the other way). */
export async function opportunitiesFor(userId: string): Promise<NearJob[]> {
  await expireJobs();
  const ids = await prisma().$queryRaw<{ id: string }[]>`
    SELECT j.id FROM job_posts j
    JOIN lgas l ON l.id = j."lgaId"
    WHERE ${OPEN_NOW} AND j."clientId" <> ${userId}
      AND (
        EXISTS (
          SELECT 1 FROM artisan_profiles a JOIN users u ON u.id = a."userId"
          WHERE a."userId" = ${userId}
            AND (CASE WHEN a.location IS NULL THEN u."stateId" = j."stateId"
                      ELSE ST_DWithin(a.location, ST_SetSRID(ST_MakePoint(l.lng, l.lat), 4326)::geography,
                                      GREATEST(a."serviceRadiusKm", ${MIN_RADIUS_KM}) * 1000) END)
            AND EXISTS (
              WITH RECURSIVE fam AS (SELECT j."tradeId" AS id UNION SELECT t.id FROM trades t JOIN fam ON t."parentId" = fam.id)
              SELECT 1 FROM fam WHERE fam.id = a."primaryTradeId"
                 OR EXISTS (SELECT 1 FROM "_ArtisanSkills" sk WHERE sk."A" = a.id AND sk."B" = fam.id)))
        OR EXISTS (
          SELECT 1 FROM contractor_profiles c
          WHERE c."userId" = ${userId} AND j."stateId" = ANY(c."serviceStateIds")
            AND EXISTS (
              WITH RECURSIVE fam AS (SELECT j."tradeId" AS id UNION SELECT t.id FROM trades t JOIN fam ON t."parentId" = fam.id)
              SELECT 1 FROM fam JOIN "_ContractorTrades" ct ON ct."B" = fam.id WHERE ct."A" = c.id))
      )
    ORDER BY j."createdAt" DESC LIMIT 50`;
  return rowsInOrder(ids);
}

export async function myJobs(userId: string): Promise<NearJob[]> {
  await expireJobs();
  const rows = await prisma().jobPost.findMany({ where: { clientId: userId }, orderBy: [{ status: "asc" }, { createdAt: "desc" }], take: 50, select: jobSelect });
  return rows.map((j) => ({ ...j, km: null }));
}

/** Whether someone other than the poster may not see this post: taken down, or the poster is suspended. */
export const hiddenJob = (job: { status: string; clientId: string; client: { status: string } }, viewerId: string | null | undefined) =>
  job.clientId !== viewerId && (job.status === "REMOVED" || job.client.status !== "ACTIVE");

export async function getJob(id: string) {
  await expireJobs();
  return prisma().jobPost.findUnique({ where: { id }, select: jobSelect });
}

/** The poster closes their post; pros still waiting are told. */
export async function closeJob(userId: string, id: string) {
  const job = await prisma().jobPost.findUnique({ where: { id }, select: { clientId: true, status: true, title: true } });
  if (!job || job.clientId !== userId || job.status !== "OPEN") throw new JobError("This job is already closed.");
  const waiting = await prisma().$transaction(async (tx) => {
    // Guarded: if the poster hired someone a moment ago, the job stays HIRED.
    const closed = await tx.jobPost.updateMany({ where: { id, clientId: userId, status: "OPEN" }, data: { status: "CLOSED", closedAt: new Date() } });
    if (!closed.count) throw new JobError("This job is already closed.");
    const q = await tx.jobQuote.findMany({ where: { jobId: id, status: { in: PENDING_QUOTES } }, select: { proId: true } });
    await tx.jobQuote.updateMany({ where: { jobId: id, status: { in: PENDING_QUOTES } }, data: { status: "DECLINED", decidedAt: new Date() } });
    return q;
  });
  await notifyMany(waiting.map((q) => ({
    userId: q.proId, kind: "QUOTE" as const, title: "A job you quoted on has closed",
    body: `The customer closed “${job.title}” without choosing a quote.`, href: `/jobs/${id}`,
  })));
}

export type NearJob = JobRow & { km: number | null };

/**
 * Open jobs anyone can browse (visitors too), nearest to `at` first, else newest first, with the
 * list filters. Callers must not show the poster's name or id to signed-out visitors.
 */
export async function openJobsNear(at: { lat: number; lng: number } | null, filters: JobFilters = NO_FILTERS, limit = 30, offset = 0): Promise<{ items: NearJob[]; total: number }> {
  await expireJobs();
  const where: Prisma.Sql[] = [OPEN_NOW];
  const point = at ? Prisma.sql`ST_SetSRID(ST_MakePoint(${at.lng}, ${at.lat}), 4326)::geography` : null;
  if (filters.q) {
    const like = "%" + escapeLike(filters.q) + "%";
    // Words match the title, the details or the trade's name ("tiling", "carpentry").
    where.push(Prisma.sql`(j.title ILIKE ${like} ESCAPE '\\' OR j.details ILIKE ${like} ESCAPE '\\' OR EXISTS (SELECT 1 FROM trades t WHERE t.id = j."tradeId" AND t.name ILIKE ${like} ESCAPE '\\'))`);
  }
  if (filters.tradeId) where.push(Prisma.sql`j."tradeId" = ANY(${await tradeFamily(filters.tradeId)}::int[])`);
  if (filters.minBudgetKobo != null) where.push(Prisma.sql`j."budgetKobo" >= ${filters.minBudgetKobo}`);
  if (filters.maxBudgetKobo != null) where.push(Prisma.sql`j."budgetKobo" <= ${filters.maxBudgetKobo}`);
  if (filters.postedDays) where.push(Prisma.sql`j."createdAt" > now() - make_interval(days => ${filters.postedDays}::int)`);
  if (point && filters.radiusKm) where.push(Prisma.sql`ST_DWithin(ST_SetSRID(ST_MakePoint(l.lng, l.lat), 4326)::geography, ${point}, ${filters.radiusKm * 1000})`);
  const cond = Prisma.join(where, " AND ");
  const km = point ? Prisma.sql`ST_Distance(ST_SetSRID(ST_MakePoint(l.lng, l.lat), 4326)::geography, ${point}) / 1000` : Prisma.sql`NULL::float`;
  const order = point ? Prisma.sql`km, j."createdAt" DESC` : Prisma.sql`j."createdAt" DESC`;
  const [ids, [{ n }]] = await Promise.all([
    prisma().$queryRaw<{ id: string; km: number | null }[]>`
      SELECT j.id, ${km} AS km FROM job_posts j JOIN lgas l ON l.id = j."lgaId" WHERE ${cond} ORDER BY ${order} LIMIT ${limit} OFFSET ${offset}`,
    prisma().$queryRaw<{ n: number }[]>`SELECT count(*)::int AS n FROM job_posts j JOIN lgas l ON l.id = j."lgaId" WHERE ${cond}`,
  ]);
  return { items: await rowsInOrder(ids), total: n };
}

const NO_FILTERS: JobFilters = { q: null, tradeId: null, radiusKm: null, minBudgetKobo: null, maxBudgetKobo: null, postedDays: null };

/** Open jobs in the same trade family, nearest to this one. */
export async function similarJobs(job: { id: string; tradeId: number; lgaId: number }, limit = 4): Promise<NearJob[]> {
  const fam = await tradeFamily(job.tradeId);
  const ids = await prisma().$queryRaw<{ id: string; km: number }[]>`
    WITH spot AS (SELECT ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography AS g FROM lgas WHERE id = ${job.lgaId})
    SELECT j.id, ST_Distance(ST_SetSRID(ST_MakePoint(l.lng, l.lat), 4326)::geography, spot.g) / 1000 AS km
    FROM job_posts j JOIN lgas l ON l.id = j."lgaId", spot
    WHERE ${OPEN_NOW} AND j.id <> ${job.id} AND j."tradeId" = ANY(${fam}::int[])
    ORDER BY km, j."createdAt" DESC LIMIT ${limit}`;
  return rowsInOrder(ids);
}

/** What a pro can check about a poster before quoting. Only shown to signed-in members. */
export async function posterStats(clientId: string) {
  const [user, posted, hires, completed] = await Promise.all([
    prisma().user.findUnique({ where: { id: clientId }, select: { createdAt: true, emailVerifiedAt: true } }),
    prisma().jobPost.count({ where: { clientId, status: { not: "REMOVED" } } }),
    prisma().jobQuote.count({ where: { status: "ACCEPTED", job: { clientId } } }),
    prisma().booking.count({ where: { clientId, status: "COMPLETED" } }),
  ]);
  return { memberSince: user?.createdAt ?? null, emailVerified: !!user?.emailVerifiedAt, jobsPosted: posted, hires, completedBookings: completed };
}

/* ── Saved jobs ── */

export async function setSaved(userId: string, jobId: string, saved: boolean) {
  if (saved) {
    const job = await prisma().jobPost.findUnique({ where: { id: jobId }, select: { status: true } });
    if (!job || job.status === "REMOVED") throw new JobError("This job isn't available.");
    await prisma().savedJob.upsert({ where: { userId_jobId: { userId, jobId } }, create: { userId, jobId }, update: {} });
  } else {
    await prisma().savedJob.deleteMany({ where: { userId, jobId } });
  }
}

export async function isSaved(userId: string, jobId: string) {
  return !!(await prisma().savedJob.findUnique({ where: { userId_jobId: { userId, jobId } }, select: { jobId: true } }));
}

/** Saved jobs, newest save first. Removed posts drop out; closed ones stay so people see what happened. */
export async function savedJobs(userId: string): Promise<NearJob[]> {
  await expireJobs();
  const rows = await prisma().savedJob.findMany({
    where: { userId, job: { status: { not: "REMOVED" } } }, orderBy: { createdAt: "desc" }, take: 100, select: { job: { select: jobSelect } },
  });
  return rows.map((r) => ({ ...r.job, km: null }));
}

/* ── Job alerts (saved searches) ── */

export const MAX_ALERTS = 10;

export async function createAlert(userId: string, input: { q: string | null; tradeId: number | null; lgaId: number | null; radiusKm: number; minBudgetKobo: number | null }) {
  if ((await prisma().jobAlert.count({ where: { userId } })) >= MAX_ALERTS) throw new JobError(`You can keep up to ${MAX_ALERTS} job alerts. Delete one first.`);
  if (input.tradeId && !(await prisma().trade.findUnique({ where: { id: input.tradeId }, select: { id: true } }))) throw new JobError("Choose a trade from the list.");
  if (input.lgaId && !(await prisma().lga.findUnique({ where: { id: input.lgaId }, select: { id: true } }))) throw new JobError("Choose an area from the list.");
  const same = await prisma().jobAlert.findFirst({ where: { userId, ...input }, select: { id: true } });
  if (same) return same;
  return prisma().jobAlert.create({ data: { userId, ...input }, select: { id: true } });
}

export async function deleteAlert(userId: string, id: string) {
  await prisma().jobAlert.deleteMany({ where: { id, userId } });
}

export async function listAlerts(userId: string) {
  return prisma().jobAlert.findMany({
    where: { userId }, orderBy: { createdAt: "desc" },
    select: { id: true, q: true, radiusKm: true, minBudgetKobo: true, createdAt: true, trade: { select: { id: true, name: true } }, lga: { select: { id: true, name: true, state: { select: { name: true } } } } },
  });
}

/** One line describing an alert, e.g. "Tiling · within 25 km of Surulere · ₦100,000+". */
export function alertLabel(a: Awaited<ReturnType<typeof listAlerts>>[number]) {
  return [a.q && `“${a.q}”`, a.trade?.name ?? "Any trade", a.lga ? `within ${a.radiusKm} km of ${a.lga.name}` : "anywhere in Nigeria",
    a.minBudgetKobo != null && `${formatKobo(a.minBudgetKobo)}+`].filter(Boolean).join(" · ");
}

/** Where "near you" means: the place asked for, else a member's saved LGA, else nowhere (newest first). */
export async function jobsArea(loc: SearchLocation, userId: string | null): Promise<{ point: { lat: number; lng: number } | null; label: string | null; lgaId: number | null }> {
  let l = loc;
  if (l.lat == null && !l.lgaId && userId) {
    const u = await prisma().user.findUnique({ where: { id: userId }, select: { lgaId: true } });
    if (u?.lgaId) l = { lat: null, lng: null, lgaId: u.lgaId };
  }
  const area = await resolveArea(l);
  if (!area) return { point: null, label: null, lgaId: null };
  if (l.lat != null) return { point: area.point, label: "you", lgaId: null };
  const lga = l.lgaId ? await prisma().lga.findUnique({ where: { id: l.lgaId }, select: { name: true, state: { select: { name: true } } } }) : null;
  return { point: area.point, label: lga ? `${lga.name}, ${lga.state.name}` : null, lgaId: l.lgaId };
}

/** Which of these jobs the member saved (for the star on list cards). */
export async function savedIds(userId: string | null | undefined, jobIds: string[]) {
  if (!userId || !jobIds.length) return new Set<string>();
  const rows = await prisma().savedJob.findMany({ where: { userId, jobId: { in: jobIds } }, select: { jobId: true } });
  return new Set(rows.map((r) => r.jobId));
}
