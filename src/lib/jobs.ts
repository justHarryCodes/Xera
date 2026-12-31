/**
 * Job post rules shared by the server, the web pages and the API: labels, how a quote's
 * status may change, and the job-list filters. Plain functions, so they're unit-tested.
 */

export const JOB_TTL_DAYS = 30; // open posts close themselves after this
export const MAX_JOB_PHOTOS = 6;
export const QUOTES_PER_DAY = 30;

export type JobStart = "ASAP" | "THIS_WEEK" | "THIS_MONTH" | "FLEXIBLE";
export type JobMaterials = "CUSTOMER" | "PRO" | "DISCUSS";
export type QuoteStatus = "SENT" | "VIEWED" | "SHORTLISTED" | "DECLINED" | "ACCEPTED" | "WITHDRAWN";
export type ReportReason = "SPAM" | "SCAM" | "WRONG_INFO" | "OFFENSIVE" | "OTHER";

export const START_LABEL: Record<JobStart, string> = {
  ASAP: "As soon as possible", THIS_WEEK: "This week", THIS_MONTH: "This month", FLEXIBLE: "Flexible",
};
export const MATERIALS_LABEL: Record<JobMaterials, string> = {
  CUSTOMER: "Customer buys materials", PRO: "Pro supplies materials", DISCUSS: "Materials to discuss",
};
export const QUOTE_STATUS_LABEL: Record<QuoteStatus, string> = {
  SENT: "Sent", VIEWED: "Seen by customer", SHORTLISTED: "Shortlisted", DECLINED: "Not chosen", ACCEPTED: "Hired", WITHDRAWN: "Withdrawn",
};
export const REPORT_REASON_LABEL: Record<ReportReason, string> = {
  SPAM: "Spam or advert", SCAM: "Looks like a scam", WRONG_INFO: "Wrong trade or details", OFFENSIVE: "Offensive", OTHER: "Something else",
};

/** Still waiting for the poster to decide. */
export const PENDING_QUOTES: QuoteStatus[] = ["SENT", "VIEWED", "SHORTLISTED"];

export type QuoteAction = "shortlist" | "decline" | "accept" | "withdraw";
/** Who may take each action: the job's poster, or the pro who sent the quote. */
export const QUOTE_ACTION_SIDE: Record<QuoteAction, "poster" | "pro"> = { shortlist: "poster", decline: "poster", accept: "poster", withdraw: "pro" };

/** The status a quote moves to, or null when the action isn't allowed from where it is. */
export function nextQuoteStatus(from: QuoteStatus, action: QuoteAction): QuoteStatus | null {
  if (!PENDING_QUOTES.includes(from)) return null; // decided or withdrawn: final
  switch (action) {
    case "shortlist": return from === "SHORTLISTED" ? null : "SHORTLISTED";
    case "decline": return "DECLINED";
    case "accept": return "ACCEPTED";
    case "withdraw": return "WITHDRAWN";
  }
}

/** A pro may send or update a quote unless the poster already decided on it. */
export const canResendQuote = (status: QuoteStatus | null) => status == null || PENDING_QUOTES.includes(status) || status === "WITHDRAWN";

/* ── List filters (web query string and API query string) ── */

export const RADIUS_CHOICES = [10, 25, 50, 100] as const;
export const POSTED_CHOICES = [1, 7, 30] as const;

export type JobFilters = {
  q: string | null;
  tradeId: number | null;
  radiusKm: number | null; // null = any distance
  minBudgetKobo: number | null;
  maxBudgetKobo: number | null;
  postedDays: number | null;
};

type Raw = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() ?? "";
const naira = (v: string) => {
  const n = Number(v.replace(/[,\s₦]/g, ""));
  return v && Number.isInteger(n) && n > 0 && n <= 100_000_000 ? n * 100 : null;
};

export function parseJobFilters(raw: Raw): JobFilters {
  const trade = Number(one(raw.trade));
  const radius = Number(one(raw.radius));
  const posted = Number(one(raw.posted));
  let min = naira(one(raw.min));
  let max = naira(one(raw.max));
  if (min != null && max != null && min > max) [min, max] = [max, min];
  return {
    q: one(raw.q).slice(0, 100) || null,
    tradeId: Number.isInteger(trade) && trade > 0 ? trade : null,
    radiusKm: (RADIUS_CHOICES as readonly number[]).includes(radius) ? radius : null,
    minBudgetKobo: min,
    maxBudgetKobo: max,
    postedDays: (POSTED_CHOICES as readonly number[]).includes(posted) ? posted : null,
  };
}

export const hasFilters = (f: JobFilters) => Object.values(f).some((v) => v != null);

/** Back to query-string form, for links (keeps the area params the caller adds). */
export function filtersToQuery(f: JobFilters): Record<string, string> {
  const out: Record<string, string> = {};
  if (f.q) out.q = f.q;
  if (f.tradeId) out.trade = String(f.tradeId);
  if (f.radiusKm) out.radius = String(f.radiusKm);
  if (f.minBudgetKobo != null) out.min = String(f.minBudgetKobo / 100);
  if (f.maxBudgetKobo != null) out.max = String(f.maxBudgetKobo / 100);
  if (f.postedDays) out.posted = String(f.postedDays);
  return out;
}

/** A photo key the poster may attach: one they uploaded for a job, or one already on the post. */
export const isOwnJobPhoto = (key: string, userId: string, existing: readonly string[] = []) =>
  existing.includes(key) || new RegExp(`^job/${userId}/[0-9a-f-]{36}\\.(jpg|png|webp)$`).test(key);
