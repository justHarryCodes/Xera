import { reportSchema } from "@/lib/validation/engagement";
import { ApiError, handler, jsonBody, ok, preflight, requireMember } from "@/server/api/v1";
import { reportJob, ReportError } from "@/server/job-reports";

export const OPTIONS = preflight;

/** Report a job to Xera's admins. Body: ReportBody. One report per member per job (sending again updates it). */
export const POST = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireMember();
  const parsed = reportSchema.safeParse(await jsonBody(req));
  if (!parsed.success) throw new ApiError(400, "INVALID", parsed.error.issues[0]?.message ?? "Choose a reason.");
  try {
    await reportJob(user.id, (await params).id, parsed.data);
    return ok({ reported: true });
  } catch (e) {
    if (e instanceof ReportError) throw new ApiError(400, "CANNOT_REPORT", e.message);
    throw e;
  }
});
