import type { Me } from "@/lib/api/v1-types";
import { ApiError, handler, ok, preflight } from "@/server/api/v1";
import { meFor } from "@/server/api/me";
import { getCurrentUser } from "@/server/auth/dal";

export const OPTIONS = preflight;

/** Who am I, plus unread counts for the tab badges. 401 when the token is missing or expired. */
export const GET = handler(async () => {
  const user = await getCurrentUser();
  if (!user) throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.");
  return ok<Me>(await meFor(user.id));
});
