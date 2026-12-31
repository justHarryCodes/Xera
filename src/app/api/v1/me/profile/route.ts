import type { ProfileSummary } from "@/lib/api/v1-types";
import { handler, ok, preflight, requireMember } from "@/server/api/v1";
import { profileSummary } from "@/server/api/profile-summary";

export const OPTIONS = preflight;

/** The Profile tab's role-specific card: trade and rating for artisans, company for contractors, shop for vendors, projects for customers. */
export const GET = handler(async () => ok<ProfileSummary>(await profileSummary((await requireMember()).id)));
