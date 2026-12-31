"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import type { FormState } from "@/app/bookings/actions";
import { parseJobFilters, type QuoteAction } from "@/lib/jobs";
import { jobAlertSchema, jobSchema, quoteSchema, reportSchema } from "@/lib/validation/engagement";
import { requireOnboardedUser, requireRole } from "@/server/auth/dal";
import { reportJob, ReportError, resolveReports } from "@/server/job-reports";
import { announceJob, closeJob, createAlert, createJob, deleteAlert, JobError, repostJob, setSaved, updateJob } from "@/server/jobs";
import { setFlashError } from "@/server/http";
import { actOnQuote, QuoteError, sendQuote } from "@/server/quotes";

const fieldErrors = (issues: { path: PropertyKey[]; message: string }[]) => {
  const out: Record<string, string> = {};
  for (const i of issues) out[String(i.path[0])] ??= i.message;
  return out;
};

/** Form fields plus the repeated photoKeys inputs from the uploader. */
const jobFields = (formData: FormData) => ({ ...Object.fromEntries(formData), photoKeys: formData.getAll("photoKeys").map(String) });

export async function postJob(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireOnboardedUser();
  const parsed = jobSchema.safeParse(jobFields(formData));
  if (!parsed.success) return { error: "Please fix the highlighted fields.", fieldErrors: fieldErrors(parsed.error.issues) };
  let id: string;
  try {
    ({ job: { id } } = await createJob(user.id, user.role, parsed.data));
  } catch (e) {
    if (e instanceof JobError) return { error: e.message };
    throw e;
  }
  after(() => announceJob(id));
  redirect(`/jobs/${id}?posted=1`);
}

export async function editJob(jobId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireOnboardedUser();
  const parsed = jobSchema.safeParse(jobFields(formData));
  if (!parsed.success) return { error: "Please fix the highlighted fields.", fieldErrors: fieldErrors(parsed.error.issues) };
  try {
    await updateJob(user.id, jobId, parsed.data);
  } catch (e) {
    if (e instanceof JobError) return { error: e.message };
    throw e;
  }
  revalidatePath(`/jobs/${jobId}`);
  redirect(`/jobs/${jobId}?edited=1`);
}

export async function closeJobAction(formData: FormData) {
  const user = await requireOnboardedUser();
  const id = String(formData.get("jobId") ?? "");
  try {
    await closeJob(user.id, id);
  } catch (e) {
    if (!(e instanceof JobError)) throw e;
  }
  revalidatePath(`/jobs/${id}`);
  revalidatePath("/jobs");
}

export async function repostJobAction(formData: FormData) {
  const user = await requireOnboardedUser();
  const id = String(formData.get("jobId") ?? "");
  let newId: string;
  try {
    ({ job: { id: newId } } = await repostJob(user.id, user.role, id));
  } catch (e) {
    if (e instanceof JobError) { await setFlashError(e.message); redirect(`/jobs/${id}?error=1`); }
    throw e;
  }
  after(() => announceJob(newId));
  redirect(`/jobs/${newId}?posted=1`);
}

export async function toggleSaveAction(formData: FormData) {
  const user = await requireOnboardedUser();
  const id = String(formData.get("jobId") ?? "");
  try {
    await setSaved(user.id, id, formData.get("save") === "1");
  } catch (e) {
    if (!(e instanceof JobError)) throw e;
  }
  revalidatePath(`/jobs/${id}`);
  revalidatePath("/jobs");
}

export async function reportJobAction(jobId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireOnboardedUser();
  const parsed = reportSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Choose a reason." };
  try {
    await reportJob(user.id, jobId, parsed.data);
  } catch (e) {
    if (e instanceof ReportError) return { error: e.message };
    throw e;
  }
  revalidatePath(`/jobs/${jobId}`);
  return { ok: true };
}

export async function sendQuoteAction(jobId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireOnboardedUser();
  const parsed = quoteSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Please fix the highlighted fields.", fieldErrors: fieldErrors(parsed.error.issues) };
  try {
    await sendQuote(user.id, user.role, jobId, parsed.data);
  } catch (e) {
    if (e instanceof QuoteError) return { error: e.message };
    throw e;
  }
  revalidatePath(`/jobs/${jobId}`);
  return { ok: true };
}

export async function quoteActionForm(formData: FormData) {
  const user = await requireOnboardedUser();
  const quoteId = String(formData.get("quoteId") ?? "");
  const jobId = String(formData.get("jobId") ?? "");
  const action = String(formData.get("action") ?? "") as QuoteAction;
  let bookingId: string | null = null;
  try {
    ({ bookingId } = await actOnQuote(user.id, quoteId, action));
  } catch (e) {
    if (e instanceof QuoteError) { await setFlashError(e.message); redirect(`/jobs/${jobId}?error=1`); }
    throw e;
  }
  revalidatePath(`/jobs/${jobId}`);
  if (bookingId) redirect(`/bookings/${bookingId}?hired=1`);
}

/** Save the current list filters (and area) as an alert. */
export async function createAlertAction(formData: FormData) {
  const user = await requireOnboardedUser();
  const f = parseJobFilters(Object.fromEntries(formData) as Record<string, string>);
  const parsed = jobAlertSchema.safeParse({
    q: f.q ?? undefined, tradeId: f.tradeId, lgaId: formData.get("lga") || null, radiusKm: f.radiusKm ?? 25, minBudgetKobo: f.minBudgetKobo,
  });
  let error: string | null = parsed.success ? null : parsed.error.issues[0]?.message ?? "Check the alert.";
  if (parsed.success) {
    try {
      await createAlert(user.id, parsed.data);
    } catch (e) {
      if (!(e instanceof JobError)) throw e;
      error = e.message;
    }
  }
  if (error) await setFlashError(error);
  redirect(error ? "/jobs?view=saved&error=1" : "/jobs?view=saved&alert=1");
}

export async function deleteAlertAction(formData: FormData) {
  const user = await requireOnboardedUser();
  await deleteAlert(user.id, String(formData.get("alertId") ?? ""));
  revalidatePath("/jobs");
}

export async function resolveReportAction(formData: FormData) {
  const admin = await requireRole("ADMIN");
  const action = formData.get("action") === "remove" ? "remove" : "dismiss";
  await resolveReports(admin.id, String(formData.get("jobId") ?? ""), action);
  revalidatePath("/admin/reports");
}
