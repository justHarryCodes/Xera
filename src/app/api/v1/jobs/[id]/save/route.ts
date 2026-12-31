import { ApiError, handler, ok, preflight, requireMember } from "@/server/api/v1";
import { JobError, setSaved } from "@/server/jobs";

export const OPTIONS = preflight;

const toggle = (saved: boolean) => handler<{ id: string }>(async (_req, { params }) => {
  const user = await requireMember();
  try {
    await setSaved(user.id, (await params).id, saved);
    return ok({ saved });
  } catch (e) {
    if (e instanceof JobError) throw new ApiError(400, "CANNOT_SAVE", e.message);
    throw e;
  }
});

/** Save a job to come back to (PUT), or un-save it (DELETE). */
export const PUT = toggle(true);
export const DELETE = toggle(false);
