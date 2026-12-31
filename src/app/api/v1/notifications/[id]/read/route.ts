import { handler, ok, preflight, requireMember } from "@/server/api/v1";
import { markNotificationRead } from "@/server/notifications";

export const OPTIONS = preflight;

/** Mark one notification read (call when the user opens it). */
export const POST = handler<{ id: string }>(async (_req, { params }) => {
  const user = await requireMember();
  await markNotificationRead(user.id, (await params).id);
  return ok({ read: true });
});
