import { signUpSchema } from "@/lib/validation/auth";
import { accounts } from "@/server/auth/accounts";
import { invalid, startFailure } from "@/server/auth/routes";
import { done, webRoute } from "@/server/auth/web-route";
import { clientIp } from "@/server/http";

/** Start a sign-up: emails a code to prove the address. No account exists until the code is right. */
export const POST = webRoute(async (req, body) => {
  const p = signUpSchema.safeParse(body);
  if (!p.success) return invalid(p.error);
  const r = await accounts().startSignUp(p.data.email, p.data.password, clientIp(req));
  if (!r.ok) return startFailure(r);
  return done({ expiresInSeconds: r.expiresInSeconds, signupId: r.signupId });
});
