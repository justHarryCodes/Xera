import type { Me, OnboardingBody } from "@/lib/api/v1-types";
import { onboardingSchema } from "@/lib/validation/onboarding";
import { ApiError, handler, jsonBody, ok, preflight } from "@/server/api/v1";
import { meFor } from "@/server/api/me";
import { getCurrentUser } from "@/server/auth/dal";
import { completeOnboardingFor } from "@/server/onboarding";

export const OPTIONS = preflight;

/** Pick a role (once) and fill in the profile. Same rules as the web form. Returns the updated user. */
export const POST = handler(async (req) => {
  const user = await getCurrentUser();
  if (!user) throw new ApiError(401, "UNAUTHENTICATED", "Sign in first.");
  if (user.role) throw new ApiError(409, "ALREADY_ONBOARDED", "Your profile is already set up.");
  const parsed = onboardingSchema.safeParse((await jsonBody(req)) as OnboardingBody);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0] ?? "form")] ??= issue.message;
    const first = parsed.error.issues[0];
    throw new ApiError(400, "INVALID", first?.message ?? "Check the form.", { field: String(first?.path[0] ?? ""), fieldErrors });
  }
  const r = await completeOnboardingFor(user.id, parsed.data);
  if (!r.ok) throw new ApiError(r.already ? 409 : 400, r.already ? "ALREADY_ONBOARDED" : "INVALID", r.error, r.fieldErrors ? { fieldErrors: r.fieldErrors } : {});
  return ok<Me>(await meFor(user.id));
});
