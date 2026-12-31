"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { formDataToObject, onboardingSchema } from "@/lib/validation/onboarding";
import { requireUser } from "@/server/auth/dal";
import { completeOnboardingFor } from "@/server/onboarding";

export type OnboardingState = {
  error?: string;
  fieldErrors?: Record<string, string>;
};

export async function completeOnboarding(_prev: OnboardingState, formData: FormData): Promise<OnboardingState> {
  const user = await requireUser();
  if (user.role) redirect("/dashboard");

  const parsed = onboardingSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      fieldErrors[key] ??= issue.message;
    }
    return { error: "Please fix the highlighted fields.", fieldErrors };
  }

  const result = await completeOnboardingFor(user.id, parsed.data);
  if (!result.ok && !result.already) return { error: result.error, fieldErrors: result.fieldErrors };

  // Name and role show in the header on every page.
  revalidatePath("/", "layout");
  redirect("/dashboard");
}
