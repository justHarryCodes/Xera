import type { DiscoverData } from "@/lib/api/v1-types";
import { areaOf, handler, ok, preflight, queryObject } from "@/server/api/v1";
import { areaLabel } from "@/server/api/area";
import { artisanCard, contractorCard, productCard } from "@/server/api/cards";
import { resolveArea } from "@/server/lookups";
import { searchArtisans } from "@/server/search/artisans";
import { searchContractors } from "@/server/search/contractors";
import { featuredArtisans, featuredContractors } from "@/server/search/featured";
import { searchProducts } from "@/server/search/products";

export const OPTIONS = preflight;

const SHELF = 10;
const PRODUCT_RADIUS_KM = 25;

/** Home/Discover feed: artisans, contractors and materials near an area (featured picks when no area). `?q=` searches all three. */
export const GET = handler(async (req) => {
  const loc = areaOf(req);
  const q = String(queryObject(req).q ?? "").trim().slice(0, 100) || undefined;
  const [area, label] = await Promise.all([resolveArea(loc), areaLabel(loc)]);
  if (!area) {
    const [artisans, contractors] = q ? [[], []] : await Promise.all([featuredArtisans(SHELF), featuredContractors(SHELF)]);
    return ok<DiscoverData>({ area: null, artisans: artisans.map(artisanCard), contractors: contractors.map(contractorCard), products: [] });
  }
  const [a, c, p] = await Promise.all([
    searchArtisans({ point: area.point, q, verifiedOnly: false, sort: "nearest", page: 1 }),
    searchContractors({ point: area.point, stateId: area.stateId, q, verifiedOnly: false, sort: "nearest", page: 1 }),
    searchProducts({ point: area.point, radiusKm: PRODUCT_RADIUS_KM, q, sort: "nearest", page: 1 }),
  ]);
  return ok<DiscoverData>({
    area: label,
    artisans: a.hits.slice(0, SHELF).map(artisanCard),
    contractors: c.hits.slice(0, SHELF).map(contractorCard),
    products: p.hits.slice(0, SHELF).map(productCard),
  });
});
