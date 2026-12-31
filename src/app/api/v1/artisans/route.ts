import type { ArtisanCard, Page } from "@/lib/api/v1-types";
import { parseArtisanSearch } from "@/lib/search-params";
import { ApiError, handler, ok, preflight, queryObject } from "@/server/api/v1";
import { artisanCard } from "@/server/api/cards";
import { resolvePoint } from "@/server/lookups";
import { ARTISAN_PAGE_SIZE, searchArtisans } from "@/server/search/artisans";

export const OPTIONS = preflight;

/** Artisans near an area. Query: lat&lng or lga (required), q, trade, verified=1, sort=nearest|experience|rate|rating, page. */
export const GET = handler(async (req) => {
  const query = parseArtisanSearch(queryObject(req));
  const point = await resolvePoint(query);
  if (!point) throw new ApiError(400, "AREA_REQUIRED", "Send lat & lng or lga.");
  const { hits, total } = await searchArtisans({
    point, q: query.q || undefined, tradeId: query.tradeId ?? undefined, verifiedOnly: query.verifiedOnly, sort: query.sort, page: query.page,
  });
  return ok<Page<ArtisanCard>>({ items: hits.map(artisanCard), total, page: query.page, pageSize: ARTISAN_PAGE_SIZE });
});
