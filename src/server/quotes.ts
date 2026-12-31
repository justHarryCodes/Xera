import "server-only";
import { Prisma } from "@/generated/prisma/client";
import type { Role } from "@/generated/prisma/enums";
import { canResendQuote, nextQuoteStatus, PENDING_QUOTES, QUOTE_ACTION_SIDE, QUOTES_PER_DAY, type QuoteAction } from "@/lib/jobs";
import { formatKobo } from "@/lib/money";
import type { QuoteInput } from "@/lib/validation/engagement";
import { bookableProvider } from "./bookings";
import { prisma } from "./db/prisma";
import { RECEIVER_ROLES } from "./jobs";
import { conversationBetween, postMessage } from "./messages";
import { notifyMany, notifyUser } from "./notifications";
import { allow } from "./redis";

export class QuoteError extends Error {}

const day = (d: Date) => d.toISOString().slice(0, 10);

/**
 * Send a quote, or update one that's still waiting. Artisans and contractors only, on open posts
 * that aren't theirs. The poster hears about a new quote, not about every edit.
 */
export async function sendQuote(proId: string, role: Role, jobId: string, input: QuoteInput) {
  if (!RECEIVER_ROLES.includes(role)) throw new QuoteError("Only artisans and contractors can send quotes.");
  if (!(await bookableProvider(proId))) throw new QuoteError("Finish your pro profile before sending quotes.");
  const job = await prisma().jobPost.findUnique({ where: { id: jobId }, select: { id: true, clientId: true, status: true, expiresAt: true, title: true, client: { select: { status: true } } } });
  if (!job || job.status === "REMOVED" || job.client.status !== "ACTIVE") throw new QuoteError("This job isn't available.");
  if (job.clientId === proId) throw new QuoteError("You can't quote on your own job.");
  if (job.status !== "OPEN" || job.expiresAt <= new Date()) throw new QuoteError("This job is closed to new quotes.");

  const existing = await prisma().jobQuote.findUnique({ where: { jobId_proId: { jobId, proId } }, select: { id: true, status: true } });
  if (!canResendQuote(existing?.status ?? null)) throw new QuoteError("The customer has already decided on your quote.");
  if (!existing && !(await allow(`quote:${proId}`, QUOTES_PER_DAY, 86_400))) throw new QuoteError(`You can send up to ${QUOTES_PER_DAY} quotes a day.`);

  const data = { priceKobo: input.priceNaira * 100, startDate: new Date(`${input.startDate}T00:00:00Z`), note: input.note };
  let quote: { id: string };
  if (existing) {
    // Guarded on the status we checked: if the poster decided in the meantime, nothing changes.
    // A withdrawn quote sent again starts over; otherwise keep where the poster had it.
    const changed = await prisma().jobQuote.updateMany({
      where: { id: existing.id, status: existing.status },
      data: { ...data, ...(existing.status === "WITHDRAWN" ? { status: "SENT", viewedAt: null } : {}) },
    });
    if (!changed.count) throw new QuoteError("The customer has just decided on your quote.");
    quote = { id: existing.id };
  } else {
    try {
      quote = await prisma().jobQuote.create({ data: { ...data, jobId, proId }, select: { id: true } });
    } catch (e) {
      // Two sends at once (a double tap): the other one already made the quote.
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw new QuoteError("Your quote is already sent. Refresh to see it.");
      throw e;
    }
  }

  if (!existing || existing.status === "WITHDRAWN") {
    const pro = await bookableProvider(proId);
    await notifyUser({
      userId: job.clientId, kind: "QUOTE",
      title: `New quote: ${formatKobo(data.priceKobo)} from ${pro?.name ?? "a pro"}`,
      body: `For “${job.title}”, can start ${input.startDate}`,
      href: `/jobs/${job.id}#quotes`, dedupeKey: `quote:${quote.id}`,
      email: { subject: `New quote for ${job.title}`, label: "Compare quotes", lines: [`${pro?.name ?? "A pro"} quoted ${formatKobo(data.priceKobo)} for “${job.title}”.`, `They can start on ${input.startDate}.`] },
      emailEvery: 3600,
    });
  }
  return quote;
}

/** Poster opened their quotes: mark new ones as seen so pros know. */
export async function markQuotesViewed(jobId: string) {
  await prisma().jobQuote.updateMany({ where: { jobId, status: "SENT" }, data: { status: "VIEWED", viewedAt: new Date() } });
}

/** Shortlist, decline or accept (the poster), or withdraw (the pro). Accepting books the pro. */
export async function actOnQuote(userId: string, quoteId: string, action: QuoteAction) {
  const q = await prisma().jobQuote.findUnique({
    where: { id: quoteId },
    select: {
      id: true, status: true, proId: true, priceKobo: true, startDate: true, note: true, jobId: true,
      job: { select: { id: true, clientId: true, status: true, title: true, details: true, stateId: true, lgaId: true } },
    },
  });
  if (!q) throw new QuoteError("This quote isn't here any more.");
  const side = QUOTE_ACTION_SIDE[action];
  if ((side === "poster" && q.job.clientId !== userId) || (side === "pro" && q.proId !== userId)) throw new QuoteError("You can't change this quote.");
  const to = nextQuoteStatus(q.status, action);
  if (!to) throw new QuoteError("This quote has already been decided.");
  if (action === "accept" && q.job.status !== "OPEN") throw new QuoteError("This job is closed. Repost it to hire someone.");

  if (action !== "accept") {
    // Guarded on the status we read, so a withdraw and a decision racing each other can't both land.
    const changed = await prisma().jobQuote.updateMany({ where: { id: q.id, status: q.status }, data: { status: to, ...(action === "decline" ? { decidedAt: new Date() } : {}) } });
    if (!changed.count) throw new QuoteError("This quote just changed. Refresh to see where it stands.");
    if (action === "decline") {
      await notifyUser({ userId: q.proId, kind: "QUOTE", title: "Your quote wasn't chosen", body: `For “${q.job.title}”`, href: `/jobs/${q.jobId}`, dedupeKey: `quote:${q.id}` });
    } else if (action === "shortlist") {
      await notifyUser({ userId: q.proId, kind: "QUOTE", title: "You're on the shortlist", body: `The customer shortlisted your quote for “${q.job.title}”.`, href: `/jobs/${q.jobId}`, dedupeKey: `quote:${q.id}` });
    }
    return { bookingId: null };
  }

  // Accept: one transaction books the pro, fills the job and closes every other quote.
  const result = await prisma().$transaction(async (tx) => {
    const fresh = await tx.jobPost.updateMany({ where: { id: q.jobId, status: "OPEN" }, data: { status: "HIRED", closedAt: new Date() } });
    if (!fresh.count) throw new QuoteError("This job was just closed.");
    const booking = await tx.booking.create({
      data: {
        clientId: q.job.clientId, providerId: q.proId, title: q.job.title, details: `${q.job.details}\n\nAgreed quote: ${formatKobo(q.priceKobo)}. ${q.note}`,
        preferredDate: q.startDate, stateId: q.job.stateId, lgaId: q.job.lgaId, budgetKobo: q.priceKobo, status: "ACCEPTED", respondedAt: new Date(),
      },
      select: { id: true },
    });
    // The quote must still be waiting (not withdrawn a moment ago); otherwise undo everything.
    const hired = await tx.jobQuote.updateMany({ where: { id: q.id, status: { in: PENDING_QUOTES } }, data: { status: "ACCEPTED", decidedAt: new Date(), bookingId: booking.id } });
    if (!hired.count) throw new QuoteError("This quote was just withdrawn.");
    const others = await tx.jobQuote.findMany({ where: { jobId: q.jobId, id: { not: q.id }, status: { in: PENDING_QUOTES } }, select: { id: true, proId: true } });
    await tx.jobQuote.updateMany({ where: { id: { in: others.map((o) => o.id) } }, data: { status: "DECLINED", decidedAt: new Date() } });
    const conv = await conversationBetween(q.job.clientId, q.proId, tx);
    await postMessage(conv.id, q.job.clientId, `Quote accepted: “${q.job.title}” for ${formatKobo(q.priceKobo)}, starting ${day(q.startDate)}`, { kind: "SYSTEM", bookingId: booking.id }, tx);
    return { bookingId: booking.id, others };
  });

  await notifyUser({
    userId: q.proId, kind: "BOOKING", title: "You're hired!", body: `Your ${formatKobo(q.priceKobo)} quote for “${q.job.title}” was accepted.`,
    href: `/bookings/${result.bookingId}`, dedupeKey: `quote:${q.id}`,
    email: { subject: `You're hired: ${q.job.title}`, label: "View booking", lines: [`Your quote of ${formatKobo(q.priceKobo)} for “${q.job.title}” was accepted.`, `Start date: ${day(q.startDate)}. Chat with the customer on Xera to plan the work.`] },
  });
  await notifyMany(result.others.map((o) => ({
    userId: o.proId, kind: "QUOTE" as const, title: "The customer hired someone else", body: `For “${q.job.title}”`, href: `/jobs/${q.jobId}`, dedupeKey: `quote:${o.id}`,
  })));
  return { bookingId: result.bookingId };
}

const proSelect = {
  id: true, fullName: true, avatarKey: true, ratingAvg: true, role: true,
  artisanProfile: { select: { id: true, verificationStatus: true, yearsExperience: true, primaryTrade: { select: { name: true } } } },
  contractorProfile: { select: { id: true, companyName: true, logoKey: true, verificationStatus: true, yearsExperience: true } },
  _count: { select: { reviewsReceived: true } },
} as const;

type ProRow = { id: string; fullName: string | null; avatarKey: string | null; ratingAvg: number | null; role: Role | null;
  artisanProfile: { id: string; verificationStatus: string; yearsExperience: number | null; primaryTrade: { name: string } } | null;
  contractorProfile: { id: string; companyName: string; logoKey: string | null; verificationStatus: string; yearsExperience: number | null } | null;
  _count: { reviewsReceived: number } };

/** Who sent a quote, in the shape the quote list shows. */
export function proSummary(p: ProRow) {
  const c = p.role === "CONTRACTOR" ? p.contractorProfile : null;
  const a = p.artisanProfile;
  return {
    id: p.id,
    name: c?.companyName ?? p.fullName ?? "Pro",
    avatarKey: c?.logoKey ?? p.avatarKey,
    subtitle: c ? "Contractor" : a?.primaryTrade.name ?? "Artisan",
    profileHref: c ? `/contractors/${c.id}` : a ? `/artisans/${a.id}` : null,
    verified: (c ?? a)?.verificationStatus === "VERIFIED",
    years: (c ?? a)?.yearsExperience ?? null,
    rating: p.ratingAvg,
    reviews: p._count.reviewsReceived,
  };
}

/** Every quote on a job, for its poster: shortlisted first, then cheapest. */
export async function quotesForJob(jobId: string) {
  const rows = await prisma().jobQuote.findMany({
    where: { jobId, status: { not: "WITHDRAWN" } },
    select: { id: true, priceKobo: true, startDate: true, note: true, status: true, createdAt: true, updatedAt: true, bookingId: true, pro: { select: proSelect } },
  });
  const rank = { ACCEPTED: 0, SHORTLISTED: 1, VIEWED: 2, SENT: 2, DECLINED: 3, WITHDRAWN: 4 } as const;
  return rows
    .map((r) => ({ ...r, pro: proSummary(r.pro as ProRow) }))
    .sort((a, b) => rank[a.status] - rank[b.status] || a.priceKobo - b.priceKobo);
}

export async function myQuoteOn(proId: string, jobId: string) {
  return prisma().jobQuote.findUnique({
    where: { jobId_proId: { jobId, proId } },
    select: { id: true, priceKobo: true, startDate: true, note: true, status: true, createdAt: true, updatedAt: true, bookingId: true },
  });
}

/** A pro's quotes with the job each is for, newest first. */
export async function myQuotes(proId: string) {
  return prisma().jobQuote.findMany({
    where: { proId }, orderBy: { updatedAt: "desc" }, take: 100,
    select: {
      id: true, priceKobo: true, startDate: true, status: true, updatedAt: true, bookingId: true,
      job: { select: { id: true, title: true, status: true, trade: { select: { name: true } }, lga: { select: { name: true } }, state: { select: { name: true } } } },
    },
  });
}
