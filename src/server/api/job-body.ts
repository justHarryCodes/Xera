import "server-only";
import type { CreateJobBody } from "@/lib/api/v1-types";
import { jobSchema } from "@/lib/validation/engagement";
import { ApiError } from "@/server/api/v1";

/** Validate a create/edit body from the app; same rules as the web form. */
export function parseJobBody(raw: Partial<CreateJobBody>) {
  const parsed = jobSchema.safeParse({ ...raw, budgetNaira: raw.budgetNaira != null ? String(raw.budgetNaira) : undefined });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0] ?? "form")] ??= issue.message;
    const first = parsed.error.issues[0];
    throw new ApiError(400, "INVALID", first?.message ?? "Check the job details.", { field: String(first?.path[0] ?? ""), fieldErrors });
  }
  return parsed.data;
}
