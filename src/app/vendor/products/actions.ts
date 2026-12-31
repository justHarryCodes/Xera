"use server";

import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { productFormToObject, productSchema } from "@/lib/validation/product";
import { prisma } from "@/server/db/prisma";
import { effectivePrice, productPriceAlerts } from "@/server/price-alerts";
import { bumpCacheGeneration } from "@/server/redis";
import { getOwnProduct, requireVendor } from "@/server/vendor";

export type ProductFormState = { error?: string; fieldErrors?: Record<string, string> };

const slugify = (s: string) =>
  s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 80) || "product";

/** Create (productId = null) or update a product. Bound with the id in the form. */
export async function saveProduct(
  productId: string | null,
  _prev: ProductFormState,
  formData: FormData,
): Promise<ProductFormState> {
  const { user, vendor } = await requireVendor();
  if (productId) await getOwnProduct(vendor.id, productId);

  const parsed = productSchema.safeParse(productFormToObject(formData));
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const [first, index, field] = issue.path;
      // stores.<i>.priceKobo → error under that store's id
      const key =
        first === "stores" && typeof index === "number" && field
          ? `price_${productFormToObject(formData).stores[index]?.storeId}`
          : String(first ?? "form");
      fieldErrors[key] ??= issue.message;
    }
    return { error: "Please fix the highlighted fields.", fieldErrors };
  }
  const input = parsed.data;

  // Only this vendor's stores, and only images this user uploaded.
  const ownStoreIds = new Set(vendor.stores.map((s) => s.id));
  if (input.stores.some((s) => !ownStoreIds.has(s.storeId))) {
    return { error: "One of the selected stores isn't yours." };
  }
  if (input.imageKeys.some((k) => !k.startsWith(`product/${user.id}/`))) {
    return { error: "One of the images isn't yours." };
  }
  const category = await prisma().materialCategory.findFirst({ where: { id: input.categoryId, isActive: true } });
  if (!category) return { error: "Please fix the highlighted fields.", fieldErrors: { categoryId: "Pick a category" } };

  const data = {
    name: input.name,
    categoryId: input.categoryId,
    brand: input.brand,
    description: input.description,
    unit: input.unit,
    priceKobo: input.priceKobo,
    isActive: input.isActive,
    imageKeys: input.imageKeys,
  };
  const storeRows = input.stores.map((s) => ({ storeId: s.storeId, inStock: s.inStock, priceKobo: s.priceKobo }));

  const before = productId ? await effectivePrice(productId) : null;
  const savedId = await prisma().$transaction(async (tx) => {
    if (productId) {
      await tx.product.update({ where: { id: productId }, data });
      await tx.storeProduct.deleteMany({ where: { productId } });
      await tx.storeProduct.createMany({ data: storeRows.map((s) => ({ ...s, productId })) });
      return productId;
    } else {
      let slug = slugify(input.name);
      if (await tx.product.findFirst({ where: { vendorProfileId: vendor.id, slug }, select: { id: true } })) {
        slug = `${slug}-${randomBytes(3).toString("hex")}`;
      }
      const created = await tx.product.create({
        data: { ...data, slug, vendorProfileId: vendor.id, stores: { create: storeRows } },
        select: { id: true },
      });
      return created.id;
    }
  });

  await bumpCacheGeneration("search:products");
  // Price drop and cheaper-nearby alerts go out after the vendor's page has loaded.
  after(() => productPriceAlerts(savedId, before));
  redirect("/vendor/products?saved=1");
}

export async function deleteProduct(productId: string) {
  const { vendor } = await requireVendor();
  await getOwnProduct(vendor.id, productId);
  await prisma().product.delete({ where: { id: productId } }); // store rows cascade
  await bumpCacheGeneration("search:products");
  redirect("/vendor/products?deleted=1");
}
