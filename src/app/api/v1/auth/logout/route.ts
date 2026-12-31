import { handler, ok, preflight } from "@/server/api/v1";
import { destroySession } from "@/server/auth/session";

export const OPTIONS = preflight;

/** Revoke the token sent in the Authorization header. */
export const POST = handler(async () => {
  await destroySession();
  return ok({ signedOut: true });
});
