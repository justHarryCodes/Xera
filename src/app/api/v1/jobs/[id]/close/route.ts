import { ApiError, handler, ok, preflight, requireMember } from "@/server/api/v1";
import { closeJob, JobError } from "@/server/jobs";

export const OPTIONS = preflight;

/** Close my open post. Pros still waiting on a quote are told. */
export const POST = handler<{ id: string }>(async (_req, { params }) => {
  const user = await requireMember();
  try {
    await closeJob(user.id, (await params).id);
    return ok({ closed: true });
  } catch (e) {
    if (e instanceof JobError) throw new ApiError(400, "CANNOT_CLOSE", e.message);
    throw e;
  }
});
