import { resetSchema } from "@/lib/validation/auth";
import { accounts } from "@/server/auth/accounts";
import { invalid, resultFailure } from "@/server/auth/routes";
import { createSession } from "@/server/auth/session";
import { done, landing, webRoute } from "@/server/auth/web-route";

/** New password (every other session is signed out), then signed in here. */
export const POST = webRoute(async (_req, body) => {
  const p = resetSchema.safeParse(body);
  if (!p.success) return invalid(p.error);
  const r = await accounts().completeReset(p.data.email, p.data.code, p.data.password);
  if (!r.ok) return resultFailure(r);
  await createSession(r.user.id);
  return done({ redirectTo: landing(r.user.role) });
});
