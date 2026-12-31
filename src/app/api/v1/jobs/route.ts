import { after } from "next/server";
import type { CreateJobBody, JobItem, JobPosted, JobView, Page } from "@/lib/api/v1-types";
import { parseJobFilters } from "@/lib/jobs";
import { jobItem } from "@/server/api/job-item";
import { parseJobBody } from "@/server/api/job-body";
import { ApiError, areaOf, handler, jsonBody, ok, preflight, queryObject, requireMember } from "@/server/api/v1";
import { getCurrentUser } from "@/server/auth/dal";
import { announceJob, createJob, JobError, jobsArea, myJobs, openJobsNear, opportunitiesFor, savedIds, savedJobs } from "@/server/jobs";

export const OPTIONS = preflight;

const PAGE = 20;

/** List jobs. `near` is public (with filters); `matched`, `mine` and `saved` need a signed-in member. */
export const GET = handler(async (req) => {
  const sp = req.nextUrl.searchParams;
  const view = (sp.get("view") ?? "near") as JobView;
  const page = Math.min(500, Math.max(1, Math.floor(Number(sp.get("page"))) || 1)); // a deep page can't force a huge scan
  if (view === "matched" || view === "mine" || view === "saved") {
    const user = await requireMember();
    const rows = view === "mine" ? await myJobs(user.id) : view === "saved" ? await savedJobs(user.id) : await opportunitiesFor(user.id);
    const saved = view === "saved" ? new Set(rows.map((r) => r.id)) : await savedIds(user.id, rows.map((r) => r.id));
    return ok<Page<JobItem>>({ items: rows.map((j) => jobItem(j, { mine: view === "mine", saved })), total: rows.length, page: 1, pageSize: rows.length || PAGE });
  }
  if (view !== "near") throw new ApiError(400, "INVALID", "Unknown view.");
  const user = await getCurrentUser();
  const area = await jobsArea(areaOf(req), user?.id ?? null);
  const { items, total } = await openJobsNear(area.point, parseJobFilters(queryObject(req)), PAGE, (page - 1) * PAGE);
  const saved = await savedIds(user?.id, items.map((j) => j.id));
  return ok<Page<JobItem>>({ items: items.map((j) => jobItem(j, { saved })), total, page, pageSize: PAGE });
});

/** Post a job (customers and contractors). Same rules as the web form; pros are alerted after the response. */
export const POST = handler(async (req) => {
  const user = await requireMember();
  const input = parseJobBody((await jsonBody(req)) as Partial<CreateJobBody>);
  try {
    const { job, tradeName, lgaName } = await createJob(user.id, user.role, input);
    after(() => announceJob(job.id));
    return ok<JobPosted>({ id: job.id, title: job.title, tradeName, lgaName }, { status: 201 });
  } catch (e) {
    if (e instanceof JobError) throw new ApiError(400, "CANNOT_POST", e.message);
    throw e;
  }
});
