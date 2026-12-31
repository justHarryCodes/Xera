import { z } from "zod";

/** Accepts 0803..., 234803..., +234803... and returns +234803... */
export function normalizeNgPhone(raw: string): string | null {
  const digits = raw.replace(/[\s()-]/g, "");
  const m = digits.match(/^(?:\+?234|0)([789][01]\d{8})$/);
  return m ? `+234${m[1]}` : null;
}

const phone = z
  .string()
  .trim()
  .transform((v, ctx) => {
    const p = normalizeNgPhone(v);
    if (!p) {
      ctx.addIssue({ code: "custom", message: "Enter a valid Nigerian phone number, e.g. 0803 123 4567" });
      return z.NEVER;
    }
    return p;
  });

const id = z.coerce.number().int().positive();
/** Checkbox group: missing key (nothing ticked) becomes []. */
const ids = (min: number, max: number, message?: string) =>
  z.preprocess((v) => v ?? [], z.array(id).min(min, message).max(max));
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => v || undefined)
    .optional();
const optionalInt = (min: number, max: number) =>
  z.preprocess((v) => (v === "" || v == null ? undefined : v), z.coerce.number().int().min(min).max(max).optional());

// Rough Nigeria bounding box: rejects obviously wrong browser locations.
const lat = z.preprocess((v) => (v === "" || v == null ? undefined : v), z.coerce.number().min(4).max(14).optional());
const lng = z.preprocess((v) => (v === "" || v == null ? undefined : v), z.coerce.number().min(2.6).max(14.7).optional());

const common = {
  fullName: z.string().trim().min(2, "Enter your full name").max(100),
  phone,
  stateId: id,
  lgaId: id,
  lat,
  lng,
};

export const onboardingSchema = z.discriminatedUnion("role", [
  z.object({ role: z.literal("CLIENT"), ...common }),

  z.object({
    role: z.literal("CONTRACTOR"),
    ...common,
    companyName: z.string().trim().min(2, "Enter your company name").max(120),
    cacNumber: optionalText(20),
    yearsExperience: optionalInt(0, 70),
    tradeIds: ids(1, 15, "Pick at least one service"),
    serviceStateIds: ids(0, 37), // own state is always added
  }),

  z.object({
    role: z.literal("ARTISAN"),
    ...common,
    primaryTradeId: id,
    skillIds: ids(0, 10),
    yearsExperience: optionalInt(0, 70),
    rateType: z.enum(["DAILY", "PER_JOB", "NEGOTIABLE"]),
    rateNaira: optionalInt(500, 10_000_000),
    serviceRadiusKm: z.coerce.number().int().min(1).max(200),
  }),

  z.object({
    role: z.literal("VENDOR"),
    ...common,
    businessName: z.string().trim().min(2, "Enter your business name").max(120),
    businessType: z.enum(["RETAILER", "WHOLESALER", "MANUFACTURER"]),
    cacNumber: optionalText(20),
    categoryIds: ids(1, 20, "Pick at least one category"),
    storeName: z.string().trim().min(2, "Enter a store name").max(120),
    storeAddress: z.string().trim().min(5, "Enter the store address").max(300),
    offersDelivery: z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean()),
    deliveryRadiusKm: optionalInt(1, 500),
  }),
]);

export type OnboardingInput = z.infer<typeof onboardingSchema>;

/** FormData → plain object; fields ending in "Ids" are read as arrays. */
export function formDataToObject(fd: FormData) {
  const out: Record<string, unknown> = {};
  for (const key of new Set(fd.keys())) {
    out[key] = key.endsWith("Ids") ? fd.getAll(key) : fd.get(key);
  }
  return out;
}
