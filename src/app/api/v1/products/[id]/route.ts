import type { ProductDetail } from "@/lib/api/v1-types";
import { ApiError, areaOf, handler, ok, preflight, url } from "@/server/api/v1";
import { priceOffers } from "@/server/compare";
import { prisma } from "@/server/db/prisma";
import { resolvePoint } from "@/server/lookups";
import { productStores } from "@/server/search/products";

export const OPTIONS = preflight;

/** A product with every store that sells it and price comparison against similar items. Optional lat&lng or lga for distances. */
export const GET = handler<{ id: string }>(async (req, { params }) => {
  const { id } = await params;
  const p = await prisma().product.findFirst({
    where: { id, isActive: true, vendor: { user: { status: "ACTIVE" } } },
    select: {
      id: true, name: true, brand: true, description: true, unit: true, priceKobo: true, imageKeys: true,
      category: { select: { name: true } },
      vendor: { select: { id: true, userId: true, businessName: true, verificationStatus: true } },
    },
  });
  if (!p) throw new ApiError(404, "NOT_FOUND", "This product isn't available.");
  const point = await resolvePoint(areaOf(req));
  const [stores, offers] = await Promise.all([productStores(p.id, point), priceOffers(p.id, point)]);
  return ok<ProductDetail>({
    id: p.id, name: p.name, brand: p.brand, description: p.description, unit: p.unit, priceKobo: p.priceKobo,
    imageUrls: p.imageKeys.map((k) => url(k)!), category: p.category.name,
    vendor: { id: p.vendor.id, userId: p.vendor.userId, name: p.vendor.businessName, verified: p.vendor.verificationStatus === "VERIFIED" },
    stores, offers,
  });
});
