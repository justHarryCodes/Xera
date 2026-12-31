import type { ContractorCard, Page } from "@/lib/api/v1-types";
import { parseContractorSearch } from "@/lib/search-params";
import { ApiError, handler, ok, preflight, queryObject } from "@/server/api/v1";
import { contractorCard } from "@/server/api/cards";
import { resolveArea } from "@/server/lookups";
import { CONTRACTOR_PAGE_SIZE, searchContractors } from "@/server/search/contractors";

export const OPTIONS = preflight;

/** Contractors who take jobs in the area's state. Query: lat&lng or lga (required), q, trade, verified=1, sort, page. */
export const GET = handler(async (req) => {
  const query = parseContractorSearch(queryObject(req));
  const area = await resolveArea(query);
  if (!area) throw new ApiError(400, "AREA_REQUIRED", "Send lat & lng or lga.");
  const { hits, total } = await searchContractors({
    point: area.point, stateId: area.stateId, q: query.q || undefined, tradeId: query.tradeId ?? undefined,
    verifiedOnly: query.verifiedOnly, sort: query.sort, page: query.page,
  });
  return ok<Page<ContractorCard>>({ items: hits.map(contractorCard), total, page: query.page, pageSize: CONTRACTOR_PAGE_SIZE });
});
