import type { Page, ProductCard } from "@/lib/api/v1-types";
import { parseSearch } from "@/lib/search-params";
import { ApiError, handler, ok, preflight, queryObject } from "@/server/api/v1";
import { productCard } from "@/server/api/cards";
import { resolvePoint } from "@/server/lookups";
import { PAGE_SIZE, searchProducts } from "@/server/search/products";

export const OPTIONS = preflight;

/** Materials in stock near an area. Query: lat&lng or lga (required), q, category, radius (km), sort=nearest|cheapest, page. */
export const GET = handler(async (req) => {
  const query = parseSearch(queryObject(req));
  const point = await resolvePoint(query);
  if (!point) throw new ApiError(400, "AREA_REQUIRED", "Send lat & lng or lga.");
  const { hits, total } = await searchProducts({
    point, radiusKm: query.radiusKm, q: query.q || undefined, categoryId: query.categoryId ?? undefined, sort: query.sort, page: query.page,
  });
  return ok<Page<ProductCard>>({ items: hits.map(productCard), total, page: query.page, pageSize: PAGE_SIZE });
});
