import { signUpVerifySchema } from "@/lib/validation/auth";
import { authRoute, tokenFor } from "@/server/api/auth-route";
import { preflight } from "@/server/api/v1";
import { accounts } from "@/server/auth/accounts";
import { invalid, resultFailure } from "@/server/auth/routes";

export const OPTIONS = preflight;

export const POST = authRoute(async (_req, body) => {
  const p = signUpVerifySchema.safeParse(body);
  if (!p.success) return invalid(p.error);
  const r = await accounts().completeSignUp(p.data.signupId, p.data.email, p.data.code);
  return r.ok ? tokenFor(r.user.id) : resultFailure(r);
});
