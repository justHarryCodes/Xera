import { signInSchema } from "@/lib/validation/auth";
import { accounts } from "@/server/auth/accounts";
import { invalid, resultFailure } from "@/server/auth/routes";
import { createSession } from "@/server/auth/session";
import { done, landing, webRoute } from "@/server/auth/web-route";
import { clientIp } from "@/server/http";

export const POST = webRoute(async (req, body) => {
  const p = signInSchema.safeParse(body);
  if (!p.success) return invalid(p.error);
  const r = await accounts().signIn(p.data.email, p.data.password, clientIp(req));
  if (!r.ok) return resultFailure(r);
  await createSession(r.user.id);
  return done({ redirectTo: landing(r.user.role) });
});
