import { signInSchema } from "@/lib/validation/auth";
import { authRoute, tokenFor } from "@/server/api/auth-route";
import { preflight } from "@/server/api/v1";
import { accounts } from "@/server/auth/accounts";
import { invalid, resultFailure } from "@/server/auth/routes";
import { clientIp } from "@/server/http";

export const OPTIONS = preflight;

export const POST = authRoute(async (req, body) => {
  const p = signInSchema.safeParse(body);
  if (!p.success) return invalid(p.error);
  const r = await accounts().signIn(p.data.email, p.data.password, clientIp(req));
  return r.ok ? tokenFor(r.user.id) : resultFailure(r);
});
