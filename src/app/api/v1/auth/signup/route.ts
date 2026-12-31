import type { SignUpData } from "@/lib/api/v1-types";
import { signUpSchema } from "@/lib/validation/auth";
import { authRoute } from "@/server/api/auth-route";
import { ok, preflight } from "@/server/api/v1";
import { accounts } from "@/server/auth/accounts";
import { invalid, startFailure } from "@/server/auth/routes";
import { clientIp } from "@/server/http";

export const OPTIONS = preflight;

export const POST = authRoute(async (req, body) => {
  const p = signUpSchema.safeParse(body);
  if (!p.success) return invalid(p.error);
  const r = await accounts().startSignUp(p.data.email, p.data.password, clientIp(req));
  if (!r.ok) return startFailure(r);
  return ok<SignUpData>({ expiresInSeconds: r.expiresInSeconds, signupId: r.signupId! });
});
