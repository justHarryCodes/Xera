import "server-only";
import type { ProfileSummary } from "@/lib/api/v1-types";
import { PENDING_QUOTES } from "@/lib/jobs";
import { prisma } from "../db/prisma";
import { url } from "./v1";

const VENDOR_TYPE = { RETAILER: "Retailer", WHOLESALER: "Wholesaler", MANUFACTURER: "Manufacturer" } as const;
const RATE = { DAILY: "per day", PER_JOB: "per job", NEGOTIABLE: "" } as const;

/**
 * What the Profile tab shows, different for each role. Every number is a real count from the
 * database; nothing is estimated or made up.
 */
export async function profileSummary(userId: string): Promise<ProfileSummary> {
  const db = prisma();
  const user = await db.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      role: true, createdAt: true, ratingAvg: true, avatarKey: true, _count: { select: { reviewsReceived: true } },
      artisanProfile: { select: { id: true, yearsExperience: true, rateType: true, rateKobo: true, isAvailable: true, verificationStatus: true, serviceRadiusKm: true, primaryTrade: { select: { name: true } }, _count: { select: { skills: true, portfolio: true } } } },
      contractorProfile: { select: { id: true, companyName: true, logoKey: true, teamSize: true, yearsExperience: true, verificationStatus: true, serviceStateIds: true, trades: { select: { name: true }, take: 3 }, _count: { select: { portfolio: true } } } },
      vendorProfile: { select: { id: true, businessName: true, businessType: true, logoKey: true, verificationStatus: true, stores: { where: { isActive: true }, select: { offersDelivery: true } } } },
    },
  });
  const since = user.createdAt.toISOString();
  const rating = user._count.reviewsReceived > 0 ? { avg: user.ratingAvg ?? 0, count: user._count.reviewsReceived } : null;
  const pendingQuotes = () => db.jobQuote.count({ where: { proId: userId, status: { in: PENDING_QUOTES } } });
  const booked = (status: ("REQUESTED" | "ACCEPTED" | "COMPLETED")[], side: "providerId" | "clientId") => db.booking.count({ where: { [side]: userId, status: { in: status } } });
  const openJobs = () => db.jobPost.count({ where: { clientId: userId, status: "OPEN", expiresAt: { gt: new Date() } } });

  if (user.role === "ARTISAN" && user.artisanProfile) {
    const a = user.artisanProfile;
    const [requests, quotes, done] = await Promise.all([booked(["REQUESTED"], "providerId"), pendingQuotes(), booked(["COMPLETED"], "providerId")]);
    return {
      kind: "artisan", since, rating, profileId: a.id, trade: a.primaryTrade.name, verified: a.verificationStatus === "VERIFIED",
      available: a.isAvailable, years: a.yearsExperience, radiusKm: a.serviceRadiusKm, skills: a._count.skills, portfolio: a._count.portfolio,
      rate: a.rateKobo != null && a.rateType !== "NEGOTIABLE" ? { kobo: a.rateKobo, per: RATE[a.rateType] } : null,
      stats: { requests, quotes, done },
    };
  }
  if (user.role === "CONTRACTOR" && user.contractorProfile) {
    const c = user.contractorProfile;
    const [quotes, active, jobs] = await Promise.all([pendingQuotes(), booked(["ACCEPTED"], "providerId"), openJobs()]);
    return {
      kind: "contractor", since, rating, profileId: c.id, company: c.companyName, logoUrl: url(c.logoKey), verified: c.verificationStatus === "VERIFIED",
      teamSize: c.teamSize, years: c.yearsExperience, states: c.serviceStateIds.length, trades: c.trades.map((t) => t.name), portfolio: c._count.portfolio,
      stats: { quotes, active, jobs },
    };
  }
  if (user.role === "VENDOR" && user.vendorProfile) {
    const v = user.vendorProfile;
    const [products, watchers] = await Promise.all([
      db.product.count({ where: { vendorProfileId: v.id, isActive: true } }),
      db.productWatch.count({ where: { product: { vendorProfileId: v.id } } }),
    ]);
    return {
      kind: "vendor", since, profileId: v.id, business: v.businessName, type: VENDOR_TYPE[v.businessType], logoUrl: url(v.logoKey),
      verified: v.verificationStatus === "VERIFIED", delivers: v.stores.some((s) => s.offersDelivery),
      stats: { products, stores: v.stores.length, watchers },
    };
  }
  // A pro whose profile isn't set up yet keeps their role (and is asked to finish), never shown as a customer.
  if (user.role === "ARTISAN" || user.role === "CONTRACTOR" || user.role === "VENDOR") {
    return { kind: "incomplete", since, role: user.role.toLowerCase() as "artisan" | "contractor" | "vendor" };
  }
  // Customers.
  const [jobs, active, done] = await Promise.all([openJobs(), booked(["REQUESTED", "ACCEPTED"], "clientId"), booked(["COMPLETED"], "clientId")]);
  return { kind: "client", since, stats: { jobs, active, done } };
}
