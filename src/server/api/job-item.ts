import "server-only";
import type { JobItem, MyQuoteItem, QuoteForPoster, QuoteItem } from "@/lib/api/v1-types";
import type { NearJob } from "@/server/jobs";
import type { myQuotes, quotesForJob } from "@/server/quotes";
import { publicUrl } from "@/server/storage/r2";

const iso = (d: Date) => d.toISOString();
const day = (d: Date) => d.toISOString().slice(0, 10);

/** API shape of a job. Never includes the poster (see JobDetail for members). */
export const jobItem = (j: NearJob, opts: { mine?: boolean; saved?: Set<string> } = {}): JobItem => ({
  id: j.id, title: j.title, details: j.details, trade: j.trade.name, area: `${j.lga.name}, ${j.state.name}`,
  status: j.status, budgetKobo: j.budgetKobo, createdAt: iso(j.createdAt), expiresAt: iso(j.expiresAt), km: j.km ?? null,
  start: j.start, materials: j.materials, siteVisit: j.siteVisit, photoUrls: j.photoKeys.map(publicUrl),
  quoteCount: j._count.quotes, saved: opts.saved?.has(j.id) ?? false,
  ...(opts.mine ? { notified: j.notified } : {}),
});

export const quoteItem = (q: { id: string; priceKobo: number; startDate: Date; note: string; status: QuoteItem["status"]; createdAt: Date; updatedAt: Date; bookingId: string | null }): QuoteItem => ({
  id: q.id, priceKobo: q.priceKobo, startDate: day(q.startDate), note: q.note, status: q.status, createdAt: iso(q.createdAt), updatedAt: iso(q.updatedAt), bookingId: q.bookingId,
});

export const quoteForPoster = (q: Awaited<ReturnType<typeof quotesForJob>>[number]): QuoteForPoster => {
  const href = q.pro.profileHref?.split("/");
  return {
    ...quoteItem(q),
    pro: {
      id: q.pro.id, name: q.pro.name, avatarUrl: q.pro.avatarKey ? publicUrl(q.pro.avatarKey) : null, subtitle: q.pro.subtitle,
      verified: q.pro.verified, years: q.pro.years, rating: q.pro.rating, reviews: q.pro.reviews,
      profile: href ? { kind: href[1] === "contractors" ? "contractor" : "artisan", id: href[2]! } : null,
    },
  };
};

export const myQuoteItem = (q: Awaited<ReturnType<typeof myQuotes>>[number]): MyQuoteItem => ({
  id: q.id, priceKobo: q.priceKobo, startDate: day(q.startDate), status: q.status, updatedAt: iso(q.updatedAt), bookingId: q.bookingId,
  job: { id: q.job.id, title: q.job.title, status: q.job.status, trade: q.job.trade.name, area: `${q.job.lga.name}, ${q.job.state.name}` },
});
