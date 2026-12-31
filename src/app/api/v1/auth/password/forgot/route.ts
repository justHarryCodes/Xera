import type { CodeSentData } from "@/lib/api/v1-types";
import { forgotSchema } from "@/lib/validation/auth";
import { authRoute } from "@/server/api/auth-route";
import { ok, preflight } from "@/server/api/v1";
import { accounts } from "@/server/auth/accounts";
import { invalid, startFailure } from "@/server/auth/routes";
import { clientIp } from "@/server/http";

export const OPTIONS = preflight;

export const POST = authRoute(async (req, body) => {
  const p = forgotSchema.safeParse(body);
  if (!p.success) return invalid(p.error);
  const r = await accounts().startReset(p.data.email, clientIp(req));
  return r.ok ? ok<CodeSentData>({ expiresInSeconds: r.expiresInSeconds }) : startFailure(r);
});
