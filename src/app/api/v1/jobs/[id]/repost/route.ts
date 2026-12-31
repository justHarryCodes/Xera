import { after } from "next/server";
import type { JobPosted } from "@/lib/api/v1-types";
import { ApiError, handler, ok, preflight, requireMember } from "@/server/api/v1";
import { announceJob, JobError, repostJob } from "@/server/jobs";

export const OPTIONS = preflight;

/** Post a closed, expired or filled job again as a new post. Returns the new post (201). */
export const POST = handler<{ id: string }>(async (_req, { params }) => {
  const user = await requireMember();
  try {
    const { job, tradeName, lgaName } = await repostJob(user.id, user.role, (await params).id);
    after(() => announceJob(job.id));
    return ok<JobPosted>({ id: job.id, title: job.title, tradeName, lgaName }, { status: 201 });
  } catch (e) {
    if (e instanceof JobError) throw new ApiError(400, "CANNOT_REPOST", e.message);
    throw e;
  }
});
