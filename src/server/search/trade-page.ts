import "server-only";
import { prisma } from "../db/prisma";
import { getAllCategories, getAllTrades, withDescendants } from "../lookups";
import { cacheGeneration, cached } from "../redis";
import { searchProducts, type ProductHit } from "./products";

export type TradeContext = {
  id: number;
  name: string;
  group: { id: number; name: string } | null; // parent trade, if this is a sub-trade
  family: number[]; // this trade and everything under it
  related: { id: number; name: string; count: number }[]; // siblings (or children of a group), with artisan counts
};

/** The trade, where it sits in the tree, and the trades next to it. Null if the id is unknown. */
export async function tradeContext(tradeId: number): Promise<TradeContext | null> {
  const all = await getAllTrades();
  const trade = all.find((t) => t.id === tradeId);
  if (!trade) return null;
  const parent = trade.parentId ? all.find((t) => t.id === trade.parentId) ?? null : null;
  const relatedNodes = parent ? all.filter((t) => t.parentId === parent.id) : all.filter((t) => t.parentId === trade.id);
  const counts = await artisanCounts();
  const countFor = (id: number) => withDescendants(all, id).reduce((n, x) => n + (counts.get(x) ?? 0), 0);
  return {
    id: trade.id,
    name: trade.name,
    group: parent ? { id: parent.id, name: parent.name } : null,
    family: withDescendants(all, trade.id),
    related: relatedNodes.map((t) => ({ id: t.id, name: t.name, count: countFor(t.id) })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
  };
}

/** Active artisans per trade, counting main trade and skills once each. */
async function artisanCounts() {
  const gen = await cacheGeneration("search:artisans");
  const rows = await cached(`trade:counts:${gen}`, 300, () =>
    prisma().$queryRaw<{ id: number; n: number }[]>`
      SELECT x.id, count(DISTINCT x.a)::int AS n FROM (
        SELECT a."primaryTradeId" AS id, a.id AS a FROM artisan_profiles a JOIN users u ON u.id = a."userId" AND u.status = 'ACTIVE'
        UNION ALL
        SELECT sk."B", a.id FROM "_ArtisanSkills" sk JOIN artisan_profiles a ON a.id = sk."A" JOIN users u ON u.id = a."userId" AND u.status = 'ACTIVE'
      ) x GROUP BY x.id`,
  );
  return new Map(rows.map((r) => [r.id, r.n]));
}

export type TradeStats = {
  artisans: number;
  verified: number;
  contractors: number;
  minDayRateKobo: number | null;
  ratingAvg: number | null; // across reviewed artisans and contractors in this trade
  reviews: number;
};

/** Headline numbers for the trade page, nationwide. All real counts; zeros when the trade is new. */
export async function tradeStats(family: number[]): Promise<TradeStats> {
  const [aGen, cGen] = await Promise.all([cacheGeneration("search:artisans"), cacheGeneration("search:contractors")]);
  return cached(`trade:stats:${family.join(",")}:${aGen}:${cGen}`, 120, async () => {
    const [row] = await prisma().$queryRaw<TradeStats[]>`
      WITH pros AS (
        SELECT u.id, 'A' AS kind, (a."verificationStatus" = 'VERIFIED') AS verified,
               CASE WHEN a."rateType" = 'DAILY' THEN a."rateKobo" END AS day_rate, u."ratingAvg", u."ratingCount"
        FROM artisan_profiles a JOIN users u ON u.id = a."userId" AND u.status = 'ACTIVE'
        WHERE a."primaryTradeId" = ANY(${family}::int[])
           OR EXISTS (SELECT 1 FROM "_ArtisanSkills" sk WHERE sk."A" = a.id AND sk."B" = ANY(${family}::int[]))
        UNION ALL
        SELECT u.id, 'C', (c."verificationStatus" = 'VERIFIED'), NULL, u."ratingAvg", u."ratingCount"
        FROM contractor_profiles c JOIN users u ON u.id = c."userId" AND u.status = 'ACTIVE'
        WHERE EXISTS (SELECT 1 FROM "_ContractorTrades" ct WHERE ct."A" = c.id AND ct."B" = ANY(${family}::int[]))
      )
      SELECT count(*) FILTER (WHERE kind = 'A')::int AS artisans,
             count(*) FILTER (WHERE verified)::int AS verified,
             count(*) FILTER (WHERE kind = 'C')::int AS contractors,
             MIN(day_rate)::int AS "minDayRateKobo",
             ROUND((SUM("ratingAvg" * "ratingCount") / NULLIF(SUM("ratingCount"), 0))::numeric, 1)::float AS "ratingAvg",
             COALESCE(SUM("ratingCount"), 0)::int AS reviews
      FROM pros`;
    return row;
  });
}

/**
 * Materials for the trade sold near the point: the nearest in-stock items from
 * each related category, one card per product, nearest first.
 */
export async function tradeMaterials(slugs: string[], point: { lat: number; lng: number }, limit = 8) {
  if (!slugs.length) return { hits: [] as ProductHit[], categories: [] as { id: number; name: string }[] };
  const cats = (await getAllCategories()).filter((c) => slugs.includes(c.slug));
  const results = await Promise.all(
    cats.map((c) => searchProducts({ point, radiusKm: 50, categoryId: c.id, sort: "nearest", page: 1 })),
  );
  const seen = new Set<string>();
  const hits = results
    .flatMap((r) => r.hits)
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .filter((h) => (seen.has(h.productId) ? false : (seen.add(h.productId), true)))
    .slice(0, limit);
  return { hits, categories: cats.map((c) => ({ id: c.id, name: c.name })) };
}
