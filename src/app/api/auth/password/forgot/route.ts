import { forgotSchema } from "@/lib/validation/auth";
import { accounts } from "@/server/auth/accounts";
import { invalid, startFailure } from "@/server/auth/routes";
import { done, webRoute } from "@/server/auth/web-route";
import { clientIp } from "@/server/http";

/** Emails a reset code if the account exists. Same answer either way. */
export const POST = webRoute(async (req, body) => {
  const p = forgotSchema.safeParse(body);
  if (!p.success) return invalid(p.error);
  const r = await accounts().startReset(p.data.email, clientIp(req));
  if (!r.ok) return startFailure(r);
  return done({ expiresInSeconds: r.expiresInSeconds });
});
