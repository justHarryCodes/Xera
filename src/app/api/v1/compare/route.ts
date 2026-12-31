import type { CompareData } from "@/lib/api/v1-types";
import { areaOf, handler, ok, preflight, queryObject, url } from "@/server/api/v1";
import { compareArtisans, compareProducts, parseIds } from "@/server/compare";
import { resolvePoint } from "@/server/lookups";

export const OPTIONS = preflight;

/** Side-by-side data. Query: products=id,id&artisans=id,id (up to 4 each), optional lat&lng or lga. */
export const GET = handler(async (req) => {
  const q = queryObject(req);
  const point = await resolvePoint(areaOf(req));
  const [products, artisans] = await Promise.all([compareProducts(parseIds(q.products), point), compareArtisans(parseIds(q.artisans), point)]);
  return ok<CompareData>({
    products: products.map(({ imageKey, ...p }) => ({ ...p, imageUrl: url(imageKey) })),
    artisans: artisans.map(({ avatarKey, ...a }) => ({ ...a, avatarUrl: url(avatarKey) })),
  });
});
