import "server-only";
import { createHash } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { tradeStem } from "@/lib/keywords";
import type { ArtisanSort } from "@/lib/search-params";
import { prisma } from "../db/prisma";
import type { LatLng } from "../db/geo";
import { getAllTrades, withDescendants } from "../lookups";
import { cacheGeneration, cached } from "../redis";

export type ArtisanSearchParams = {
  point: LatLng;
  q?: string;
  tradeId?: number;
  verifiedOnly: boolean;
  sort: ArtisanSort;
  page: number;
};

export type ArtisanHit = {
  id: string;
  fullName: string;
  avatarKey: string | null;
  trade: string;
  skills: string[];
  yearsExperience: number | null;
  rateType: "DAILY" | "PER_JOB" | "NEGOTIABLE";
  rateKobo: number | null;
  verified: boolean;
  area: string | null; // "Surulere, Lagos"
  distanceKm: number; // whole km, never below 1
  portfolioCount: number;
  coverKey: string | null; // newest portfolio photo, for cards
  ratingAvg: number | null;
  ratingCount: number;
};

export const ARTISAN_PAGE_SIZE = 20;

const likePattern = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

/**
 * Artisans who will travel to `point`: the point is inside their own service radius.
 *
 * Privacy: an artisan's location is often their home, so we only ever return the
 * distance rounded to whole kilometres plus their LGA, never coordinates.
 */
export async function searchArtisans(p: ArtisanSearchParams): Promise<{ hits: ArtisanHit[]; total: number }> {
  const key = createHash("sha1").update(JSON.stringify(p)).digest("hex");
  const gen = await cacheGeneration("search:artisans");
  return cached(`search:artisans:${gen}:${key}`, 60, () => runSearch(p));
}

async function runSearch(p: ArtisanSearchParams) {
  const point = Prisma.sql`ST_SetSRID(ST_MakePoint(${p.point.lng}, ${p.point.lat}), 4326)::geography`;
  const filters: Prisma.Sql[] = [
    Prisma.sql`u.status = 'ACTIVE' AND u.role = 'ARTISAN' AND a."isAvailable" AND a.location IS NOT NULL`,
    Prisma.sql`ST_DWithin(a.location, ${point}, a."serviceRadiusKm" * 1000)`,
  ];

  if (p.tradeId) {
    // "Finishing" also matches Tiling, POP Ceiling…; a skill counts as well as the main trade.
    const ids = withDescendants(await getAllTrades(), p.tradeId);
    filters.push(Prisma.sql`(a."primaryTradeId" = ANY(${ids}::int[])
      OR EXISTS (SELECT 1 FROM "_ArtisanSkills" sk WHERE sk."A" = a.id AND sk."B" = ANY(${ids}::int[])))`);
  }
  const q = p.q?.trim();
  if (q) {
    const pattern = likePattern(q);
    const trade = likePattern(tradeStem(q)); // "tiler" → "%til%" → Tiling
    filters.push(Prisma.sql`(u."fullName" ILIKE ${pattern} OR a.bio ILIKE ${pattern} OR t.name ILIKE ${trade}
      OR EXISTS (SELECT 1 FROM "_ArtisanSkills" sk JOIN trades st ON st.id = sk."B" WHERE sk."A" = a.id AND st.name ILIKE ${trade}))`);
  }
  if (p.verifiedOnly) filters.push(Prisma.sql`a."verificationStatus" = 'VERIFIED'`);

  const orderBy = {
    nearest: Prisma.sql`"distanceKm" ASC, verified DESC`,
    experience: Prisma.sql`a."yearsExperience" DESC NULLS LAST, "distanceKm" ASC`,
    rate: Prisma.sql`(a."rateKobo" IS NULL) ASC, a."rateKobo" ASC, "distanceKm" ASC`,
    rating: Prisma.sql`u."ratingAvg" DESC NULLS LAST, u."ratingCount" DESC, "distanceKm" ASC`,
  }[p.sort];

  const rows = await prisma().$queryRaw<(ArtisanHit & { total: number })[]>`
    SELECT
      a.id, u."fullName", u."avatarKey", t.name AS trade, u."ratingAvg", u."ratingCount",
      ARRAY(SELECT st.name FROM "_ArtisanSkills" sk JOIN trades st ON st.id = sk."B"
            WHERE sk."A" = a.id ORDER BY st.name) AS skills,
      a."yearsExperience", a."rateType"::text AS "rateType", a."rateKobo",
      (a."verificationStatus" = 'VERIFIED') AS verified,
      CASE WHEN l.name IS NULL THEN s.name ELSE l.name || ', ' || s.name END AS area,
      GREATEST(1, ROUND(ST_Distance(a.location, ${point}) / 1000.0))::int AS "distanceKm",
      (SELECT count(*) FROM portfolio_items pi WHERE pi."artisanProfileId" = a.id)::int AS "portfolioCount",
      (SELECT pi."imageKeys"[1] FROM portfolio_items pi
        WHERE pi."artisanProfileId" = a.id AND cardinality(pi."imageKeys") > 0
        ORDER BY pi."createdAt" DESC LIMIT 1) AS "coverKey",
      (count(*) OVER ())::int AS total
    FROM artisan_profiles a
    JOIN users u  ON u.id = a."userId"
    JOIN trades t ON t.id = a."primaryTradeId"
    LEFT JOIN lgas l   ON l.id = u."lgaId"
    LEFT JOIN states s ON s.id = u."stateId"
    WHERE ${Prisma.join(filters, " AND ")}
    ORDER BY ${orderBy}
    LIMIT ${ARTISAN_PAGE_SIZE} OFFSET ${(p.page - 1) * ARTISAN_PAGE_SIZE}`;

  const total = rows[0]?.total ?? 0;
  for (const row of rows) delete (row as Partial<typeof row>).total;
  return { total, hits: rows as ArtisanHit[] };
}

/** Whole-km distance from a point to an artisan, or null if either is unknown. */
export async function artisanDistanceKm(artisanId: string, point: LatLng | null): Promise<number | null> {
  if (!point) return null;
  const [row] = await prisma().$queryRaw<{ km: number | null }[]>`
    SELECT GREATEST(1, ROUND(ST_Distance(location,
             ST_SetSRID(ST_MakePoint(${point.lng}, ${point.lat}), 4326)::geography) / 1000.0))::int AS km
    FROM artisan_profiles WHERE id = ${artisanId} AND location IS NOT NULL`;
  return row?.km ?? null;
}
