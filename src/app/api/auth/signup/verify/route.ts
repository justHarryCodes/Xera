import { signUpVerifySchema } from "@/lib/validation/auth";
import { accounts } from "@/server/auth/accounts";
import { invalid, resultFailure } from "@/server/auth/routes";
import { createSession } from "@/server/auth/session";
import { done, landing, webRoute } from "@/server/auth/web-route";

/** The code proves the email: create the account and sign in. */
export const POST = webRoute(async (_req, body) => {
  const p = signUpVerifySchema.safeParse(body);
  if (!p.success) return invalid(p.error);
  const r = await accounts().completeSignUp(p.data.signupId, p.data.email, p.data.code);
  if (!r.ok) return resultFailure(r);
  await createSession(r.user.id);
  return done({ redirectTo: landing(r.user.role) });
});
