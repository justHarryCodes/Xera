import "server-only";
import { createHash } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { tradeStem } from "@/lib/keywords";
import type { ContractorSort } from "@/lib/search-params";
import { prisma } from "../db/prisma";
import type { LatLng } from "../db/geo";
import { getAllTrades, withDescendants } from "../lookups";
import { cacheGeneration, cached } from "../redis";

/** A contractor whose office is this close also matches, even if they didn't tick your state. */
export const NEARBY_KM = 50;
export const CONTRACTOR_PAGE_SIZE = 20;

export type ContractorSearchParams = {
  point: LatLng;
  stateId: number | null;
  q?: string;
  tradeId?: number;
  verifiedOnly: boolean;
  sort: ContractorSort;
  page: number;
};

export type ContractorHit = {
  id: string;
  companyName: string;
  logoKey: string | null;
  services: string[];
  states: string[];
  yearsExperience: number | null;
  teamSize: number | null;
  verified: boolean;
  area: string | null;
  distanceKm: number; // whole km, never below 1 (office may be a home address)
  portfolioCount: number;
  coverKey: string | null; // newest portfolio photo, for cards
  ratingAvg: number | null;
  ratingCount: number;
};

const likePattern = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

/** Contractors who take jobs in the searcher's state, or whose office is nearby. */
export async function searchContractors(p: ContractorSearchParams) {
  const key = createHash("sha1").update(JSON.stringify(p)).digest("hex");
  const gen = await cacheGeneration("search:contractors");
  return cached(`search:contractors:${gen}:${key}`, 60, () => runSearch(p));
}

async function runSearch(p: ContractorSearchParams): Promise<{ hits: ContractorHit[]; total: number }> {
  const point = Prisma.sql`ST_SetSRID(ST_MakePoint(${p.point.lng}, ${p.point.lat}), 4326)::geography`;
  const coverage = p.stateId
    ? Prisma.sql`(${p.stateId}::int = ANY(c."serviceStateIds") OR ST_DWithin(c.location, ${point}, ${NEARBY_KM * 1000}))`
    : Prisma.sql`ST_DWithin(c.location, ${point}, ${NEARBY_KM * 1000})`;

  const filters: Prisma.Sql[] = [
    Prisma.sql`u.status = 'ACTIVE' AND u.role = 'CONTRACTOR' AND c.location IS NOT NULL`,
    coverage,
  ];
  if (p.tradeId) {
    const ids = withDescendants(await getAllTrades(), p.tradeId);
    filters.push(Prisma.sql`EXISTS (SELECT 1 FROM "_ContractorTrades" ct WHERE ct."A" = c.id AND ct."B" = ANY(${ids}::int[]))`);
  }
  const q = p.q?.trim();
  if (q) {
    const pattern = likePattern(q);
    const trade = likePattern(tradeStem(q));
    filters.push(Prisma.sql`(c."companyName" ILIKE ${pattern} OR c.bio ILIKE ${pattern}
      OR EXISTS (SELECT 1 FROM "_ContractorTrades" ct JOIN trades t ON t.id = ct."B" WHERE ct."A" = c.id AND t.name ILIKE ${trade}))`);
  }
  if (p.verifiedOnly) filters.push(Prisma.sql`c."verificationStatus" = 'VERIFIED'`);

  const orderBy =
    p.sort === "experience" ? Prisma.sql`c."yearsExperience" DESC NULLS LAST, "distanceKm" ASC`
    : p.sort === "rating" ? Prisma.sql`u."ratingAvg" DESC NULLS LAST, u."ratingCount" DESC, "distanceKm" ASC`
    : Prisma.sql`"distanceKm" ASC, verified DESC`;

  const rows = await prisma().$queryRaw<(ContractorHit & { total: number })[]>`
    SELECT
      c.id, c."companyName", c."logoKey", c."yearsExperience", c."teamSize", u."ratingAvg", u."ratingCount",
      ARRAY(SELECT t.name FROM "_ContractorTrades" ct JOIN trades t ON t.id = ct."B"
            WHERE ct."A" = c.id ORDER BY t.name) AS services,
      ARRAY(SELECT st.name FROM states st WHERE st.id = ANY(c."serviceStateIds") ORDER BY st.name) AS states,
      (c."verificationStatus" = 'VERIFIED') AS verified,
      CASE WHEN l.name IS NULL THEN s.name ELSE l.name || ', ' || s.name END AS area,
      GREATEST(1, ROUND(ST_Distance(c.location, ${point}) / 1000.0))::int AS "distanceKm",
      (SELECT count(*) FROM portfolio_items pi WHERE pi."contractorProfileId" = c.id)::int AS "portfolioCount",
      (SELECT pi."imageKeys"[1] FROM portfolio_items pi
        WHERE pi."contractorProfileId" = c.id AND cardinality(pi."imageKeys") > 0
        ORDER BY pi."createdAt" DESC LIMIT 1) AS "coverKey",
      (count(*) OVER ())::int AS total
    FROM contractor_profiles c
    JOIN users u ON u.id = c."userId"
    LEFT JOIN lgas l   ON l.id = u."lgaId"
    LEFT JOIN states s ON s.id = u."stateId"
    WHERE ${Prisma.join(filters, " AND ")}
    ORDER BY ${orderBy}
    LIMIT ${CONTRACTOR_PAGE_SIZE} OFFSET ${(p.page - 1) * CONTRACTOR_PAGE_SIZE}`;

  const total = rows[0]?.total ?? 0;
  for (const row of rows) delete (row as Partial<typeof row>).total;
  return { total, hits: rows as ContractorHit[] };
}

/** Whole-km distance from a point to a contractor's office, or null. */
export async function contractorDistanceKm(id: string, point: LatLng | null): Promise<number | null> {
  if (!point) return null;
  const [row] = await prisma().$queryRaw<{ km: number | null }[]>`
    SELECT GREATEST(1, ROUND(ST_Distance(location,
             ST_SetSRID(ST_MakePoint(${point.lng}, ${point.lat}), 4326)::geography) / 1000.0))::int AS km
    FROM contractor_profiles WHERE id = ${id} AND location IS NOT NULL`;
  return row?.km ?? null;
}
