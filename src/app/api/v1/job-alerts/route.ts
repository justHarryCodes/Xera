import type { JobAlertItem } from "@/lib/api/v1-types";
import { jobAlertSchema } from "@/lib/validation/engagement";
import { ApiError, handler, jsonBody, ok, preflight, requireMember } from "@/server/api/v1";
import { alertLabel, createAlert, JobError, listAlerts } from "@/server/jobs";

export const OPTIONS = preflight;

const items = async (userId: string): Promise<JobAlertItem[]> =>
  (await listAlerts(userId)).map((a) => ({ id: a.id, label: alertLabel(a), createdAt: a.createdAt.toISOString() }));

/** My job alerts (saved searches). */
export const GET = handler(async () => ok(await items((await requireMember()).id)));

/** Save a search as an alert. Body: JobAlertBody. Returns the full list. */
export const POST = handler(async (req) => {
  const user = await requireMember();
  const parsed = jobAlertSchema.safeParse(await jsonBody(req));
  if (!parsed.success) throw new ApiError(400, "INVALID", parsed.error.issues[0]?.message ?? "Check the alert.");
  try {
    await createAlert(user.id, parsed.data);
  } catch (e) {
    if (e instanceof JobError) throw new ApiError(400, "CANNOT_SAVE", e.message);
    throw e;
  }
  return ok(await items(user.id), { status: 201 });
});
