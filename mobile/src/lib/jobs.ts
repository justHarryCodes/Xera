import type { JobMaterials, JobStart, QuoteStatus, ReportReason } from '@xera/api';

/** Same wording as the website (src/lib/jobs.ts there). */
export const START_LABEL: Record<JobStart, string> = { ASAP: 'As soon as possible', THIS_WEEK: 'This week', THIS_MONTH: 'This month', FLEXIBLE: 'Flexible' };
export const MATERIALS_LABEL: Record<JobMaterials, string> = { CUSTOMER: 'Customer buys materials', PRO: 'Pro supplies materials', DISCUSS: 'Materials to discuss' };
export const QUOTE_STATUS_LABEL: Record<QuoteStatus, string> = {
  SENT: 'Sent', VIEWED: 'Seen by customer', SHORTLISTED: 'Shortlisted', DECLINED: 'Not chosen', ACCEPTED: 'Hired', WITHDRAWN: 'Withdrawn',
};
export const REPORT_REASON_LABEL: Record<ReportReason, string> = {
  SPAM: 'Spam or advert', SCAM: 'Looks like a scam', WRONG_INFO: 'Wrong trade or details', OFFENSIVE: 'Offensive', OTHER: 'Something else',
};
export const MAX_JOB_PHOTOS = 6;
export const PENDING: QuoteStatus[] = ['SENT', 'VIEWED', 'SHORTLISTED'];

/** List filters, as query-string values (what the API and the filter screen pass around). */
export type JobFilterParams = { q?: string; trade?: string; radius?: string; min?: string; max?: string; posted?: string };
export const FILTER_KEYS = ['q', 'trade', 'radius', 'min', 'max', 'posted'] as const;
export const activeFilters = (f: JobFilterParams) => FILTER_KEYS.filter((k) => k !== 'q' && f[k]).length;
export const quotesLabel = (n: number) => (n === 0 ? 'No quotes yet' : n === 1 ? '1 quote' : `${n} quotes`);
