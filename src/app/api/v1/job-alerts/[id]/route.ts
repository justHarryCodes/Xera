import { handler, ok, preflight, requireMember } from "@/server/api/v1";
import { deleteAlert } from "@/server/jobs";

export const OPTIONS = preflight;

/** Stop a job alert. */
export const DELETE = handler<{ id: string }>(async (_req, { params }) => {
  const user = await requireMember();
  await deleteAlert(user.id, (await params).id);
  return ok({ deleted: true });
});
