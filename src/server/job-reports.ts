import "server-only";
import type { ReportReason } from "@/lib/jobs";
import { prisma } from "./db/prisma";
import { notifyMany, notifyUser } from "./notifications";
import { allow } from "./redis";

export class ReportError extends Error {}

/** Members report a job once each. Admins see it in the queue at /admin/reports. */
export async function reportJob(userId: string, jobId: string, input: { reason: ReportReason; note: string | null }) {
  const job = await prisma().jobPost.findUnique({ where: { id: jobId }, select: { clientId: true, status: true } });
  if (!job || job.status === "REMOVED") throw new ReportError("This job isn't available.");
  if (job.clientId === userId) throw new ReportError("You can't report your own job. Close it instead.");
  if (!(await allow(`report:${userId}`, 20, 86_400))) throw new ReportError("You've sent a lot of reports today. Try again tomorrow.");
  await prisma().jobReport.upsert({
    where: { jobId_reporterId: { jobId, reporterId: userId } },
    create: { jobId, reporterId: userId, reason: input.reason, note: input.note },
    update: { reason: input.reason, note: input.note, status: "OPEN", resolvedAt: null, resolvedById: null },
  });
  const admins = await prisma().user.findMany({ where: { role: "ADMIN", status: "ACTIVE" }, select: { id: true } });
  await notifyMany(admins.map((a) => ({ userId: a.id, kind: "QUOTE" as const, title: "A job was reported", body: input.reason, href: "/admin/reports", dedupeKey: `report:${jobId}` })));
}

export async function hasReported(userId: string, jobId: string) {
  return !!(await prisma().jobReport.findUnique({ where: { jobId_reporterId: { jobId, reporterId: userId } }, select: { id: true } }));
}

/** Jobs with open reports, most-reported first. */
export async function reportQueue() {
  const reports = await prisma().jobReport.findMany({
    where: { status: "OPEN" }, orderBy: { createdAt: "asc" },
    select: {
      id: true, reason: true, note: true, createdAt: true, reporter: { select: { fullName: true, email: true } },
      job: { select: { id: true, title: true, details: true, status: true, createdAt: true, trade: { select: { name: true } }, lga: { select: { name: true } }, client: { select: { fullName: true, email: true } } } },
    },
  });
  const byJob = new Map<string, { job: (typeof reports)[number]["job"]; reports: Omit<(typeof reports)[number], "job">[] }>();
  for (const { job, ...r } of reports) {
    const entry = byJob.get(job.id) ?? { job, reports: [] };
    entry.reports.push(r);
    byJob.set(job.id, entry);
  }
  return [...byJob.values()].sort((a, b) => b.reports.length - a.reports.length);
}

/** Take the job down (its reports are actioned, the poster is told) or dismiss the reports. */
export async function resolveReports(adminId: string, jobId: string, action: "remove" | "dismiss") {
  const now = new Date();
  const job = await prisma().jobPost.findUnique({ where: { id: jobId }, select: { clientId: true, title: true, status: true } });
  if (!job) throw new ReportError("This job isn't here any more.");
  await prisma().$transaction(async (tx) => {
    await tx.jobReport.updateMany({ where: { jobId, status: "OPEN" }, data: { status: action === "remove" ? "ACTIONED" : "DISMISSED", resolvedById: adminId, resolvedAt: now } });
    if (action === "remove") {
      await tx.jobPost.update({ where: { id: jobId }, data: { status: "REMOVED", closedAt: job.status === "OPEN" ? now : undefined } });
      await tx.jobQuote.updateMany({ where: { jobId, status: { in: ["SENT", "VIEWED", "SHORTLISTED"] } }, data: { status: "DECLINED", decidedAt: now } });
    }
  });
  if (action === "remove") {
    await notifyUser({
      userId: job.clientId, kind: "QUOTE", title: "Your job post was taken down",
      body: `“${job.title}” broke Xera's rules for job posts. Reply to our email if you think this is a mistake.`, href: "/jobs?view=mine",
      email: { subject: "Your job post was taken down", label: "Your job posts", lines: [`We took down “${job.title}” after members reported it and we reviewed it.`, "If you think this is a mistake, reply to this email."] },
    });
  }
}
