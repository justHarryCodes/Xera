import { resetSchema } from "@/lib/validation/auth";
import { authRoute, tokenFor } from "@/server/api/auth-route";
import { preflight } from "@/server/api/v1";
import { accounts } from "@/server/auth/accounts";
import { invalid, resultFailure } from "@/server/auth/routes";

export const OPTIONS = preflight;

export const POST = authRoute(async (_req, body) => {
  const p = resetSchema.safeParse(body);
  if (!p.success) return invalid(p.error);
  const r = await accounts().completeReset(p.data.email, p.data.code, p.data.password);
  return r.ok ? tokenFor(r.user.id) : resultFailure(r);
});
