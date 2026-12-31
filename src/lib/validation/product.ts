import { z } from "zod";
import { nairaToKobo } from "@/lib/money";
import { UNIT_VALUES } from "@/lib/units";

const price = (required: boolean) =>
  z
    .string()
    .trim()
    .transform((v, ctx) => {
      if (!v) {
        if (required) ctx.addIssue({ code: "custom", message: "Enter a price" });
        return null;
      }
      const kobo = nairaToKobo(v);
      if (kobo == null || kobo < 100 || kobo > 2_000_000_000) {
        ctx.addIssue({ code: "custom", message: "Enter a price between ₦1 and ₦20,000,000" });
        return z.NEVER;
      }
      return kobo;
    });

export const IMAGE_KEY = /^product\/[A-Za-z0-9_-]+\/[0-9a-f-]{36}\.(jpg|png|webp)$/;
export const MAX_PRODUCT_IMAGES = 8;

export const productSchema = z.object({
  name: z.string().trim().min(2, "Enter the product name").max(150),
  categoryId: z.coerce.number({ error: "Pick a category" }).int().positive("Pick a category"),
  brand: z.string().trim().max(80).transform((v) => v || null),
  description: z.string().trim().max(2000).transform((v) => v || null),
  unit: z.enum(UNIT_VALUES, { error: "Pick a unit" }),
  priceKobo: price(true).pipe(z.number()),
  isActive: z.boolean(),
  imageKeys: z.array(z.string().regex(IMAGE_KEY, "Invalid image")).max(MAX_PRODUCT_IMAGES),
  stores: z
    .array(z.object({ storeId: z.string().min(1), inStock: z.boolean(), priceKobo: price(false) }))
    .min(1, "Pick at least one store that sells this product"),
});

export type ProductInput = z.infer<typeof productSchema>;

/**
 * Form layout: per-store fields are `store_<id>` (sells it), `inStock_<id>`, `price_<id>`.
 */
export function productFormToObject(fd: FormData) {
  const str = (k: string) => String(fd.get(k) ?? "");
  const storeIds = fd.getAll("storeIds").map(String);
  return {
    name: str("name"),
    categoryId: str("categoryId"),
    brand: str("brand"),
    description: str("description"),
    unit: str("unit"),
    priceKobo: str("price"),
    isActive: fd.get("isActive") === "on",
    imageKeys: fd.getAll("imageKeys").map(String),
    stores: storeIds
      .filter((id) => fd.get(`store_${id}`) === "on")
      .map((id) => ({ storeId: id, inStock: fd.get(`inStock_${id}`) === "on", priceKobo: str(`price_${id}`) })),
  };
}
