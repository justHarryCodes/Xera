import { z } from "zod";
import { MAX_JOB_PHOTOS } from "@/lib/jobs";

const text = (min: number, max: number, field: string) =>
  z.string().trim().min(min, `${field} is too short`).max(max, `${field} is too long`);

/** Lagos-time "today" as YYYY-MM-DD, so a date picked today is never "in the past". */
export function todayInLagos(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(now);
}

export const bookingSchema = z.object({
  providerId: z.string().min(1),
  title: text(4, 80, "Job title"),
  details: text(10, 2000, "Job details"),
  preferredDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date")
    .refine((d) => d >= todayInLagos(), "Pick today or a later date"),
  stateId: z.coerce.number().int().positive("Choose a state"),
  lgaId: z.coerce.number().int().positive("Choose an LGA"),
  address: z.string().trim().max(200).optional().transform((v) => v || null),
  budgetNaira: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? Number(v.replace(/[,\s₦]/g, "")) : null))
    .refine((v) => v == null || (Number.isInteger(v) && v > 0 && v <= 100_000_000), "Enter a budget in naira, or leave it empty"),
});
export type BookingInput = z.infer<typeof bookingSchema>;

/** An open job post: same fields as a booking, minus the provider and date, plus the trade. */
const checkbox = z.preprocess((v) => v === true || v === "true" || v === "on" || v === "1", z.boolean());

export const jobSchema = bookingSchema.omit({ providerId: true, preferredDate: true, address: true }).extend({
  tradeId: z.coerce.number().int().positive("Choose the kind of work"),
  start: z.enum(["ASAP", "THIS_WEEK", "THIS_MONTH", "FLEXIBLE"]).default("FLEXIBLE"),
  materials: z.enum(["CUSTOMER", "PRO", "DISCUSS"]).default("DISCUSS"),
  siteVisit: checkbox.default(false),
  photoKeys: z.array(z.string().max(300)).max(MAX_JOB_PHOTOS, `Up to ${MAX_JOB_PHOTOS} photos`).default([]),
});

/** A pro's price for a job: amount, when they can start, and what's included. */
export const quoteSchema = z.object({
  priceNaira: z
    .string()
    .trim()
    .transform((v) => Number(v.replace(/[,\s₦]/g, "")))
    .refine((v) => Number.isInteger(v) && v >= 1000 && v <= 100_000_000, "Enter your price in naira (at least ₦1,000)"),
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a start date")
    .refine((d) => d >= todayInLagos(), "Pick today or a later date")
    .refine((d) => d <= todayInLagos(new Date(Date.now() + 365 * 86_400_000)), "Pick a date within a year"),
  note: text(10, 1000, "Note"),
});
export type QuoteInput = z.infer<typeof quoteSchema>;

export const reportSchema = z.object({
  reason: z.enum(["SPAM", "SCAM", "WRONG_INFO", "OFFENSIVE", "OTHER"], { message: "Choose a reason" }),
  note: z.string().trim().max(500, "Keep it under 500 characters").optional().transform((v) => v || null),
});

export const jobAlertSchema = z.object({
  q: z.string().trim().max(100).optional().transform((v) => v || null),
  tradeId: z.coerce.number().int().positive().optional().nullable().transform((v) => v ?? null),
  lgaId: z.coerce.number().int().positive().optional().nullable().transform((v) => v ?? null),
  radiusKm: z.coerce.number().int().refine((v) => [10, 25, 50, 100].includes(v), "Pick a distance").default(25),
  minBudgetKobo: z.coerce.number().int().positive().optional().nullable().transform((v) => v ?? null),
});
export type JobInput = z.infer<typeof jobSchema>;

export const reasonSchema = z.string().trim().max(300).optional().transform((v) => v || null);

export const reviewSchema = z.object({
  rating: z.coerce.number().int().min(1, "Choose a star rating").max(5),
  body: z.string().trim().max(1500, "Review is too long").optional().transform((v) => v || null),
});

export const replySchema = text(2, 1000, "Reply");

export const messageSchema = text(1, 2000, "Message");
