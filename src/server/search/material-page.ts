import "server-only";
import type { Unit } from "@/lib/units";
import { prisma } from "../db/prisma";
import { getAllCategories, getAllTrades, withDescendants } from "../lookups";
import { cacheGeneration, cached } from "../redis";
import { searchArtisans } from "./artisans";
import { productCountsByCategory, type FeaturedVendor } from "./featured";

export type CategoryContext = {
  id: number;
  name: string;
  parent: { id: number; name: string } | null;
  family: number[];
  related: { id: number; name: string; count: number }[]; // siblings, or children of a top-level group
};

export async function categoryContext(categoryId: number): Promise<CategoryContext | null> {
  const all = await getAllCategories();
  const node = all.find((c) => c.id === categoryId);
  if (!node) return null;
  const parent = node.parentId ? all.find((c) => c.id === node.parentId) ?? null : null;
  // A leaf (Floor Tiles) shows its siblings; a middle node (Tiles) its children if it has any, else siblings.
  const children = all.filter((c) => c.parentId === node.id);
  const relatedNodes = !parent ? children : children.length ? [node, ...children] : all.filter((c) => c.parentId === parent.id);
  const counts = await productCountsByCategory();
  const count = (id: number) => withDescendants(all, id).reduce((n, x) => n + (counts[x] ?? 0), 0);
  return {
    id: node.id,
    name: node.name,
    parent: parent ? { id: parent.id, name: parent.name } : null,
    family: withDescendants(all, node.id),
    related: relatedNodes.map((c) => ({ id: c.id, name: c.name, count: count(c.id) })),
  };
}

export type CategoryStats = {
  products: number;
  vendors: number;
  stores: number;
  deliveryStores: number;
  lowest: { priceKobo: number; unit: Unit } | null;
};

/** In-stock numbers for the category, nationwide. */
export async function categoryStats(family: number[]): Promise<CategoryStats> {
  const gen = await cacheGeneration("search:products");
  return cached(`category:stats:${family.join(",")}:${gen}`, 120, async () => {
    const [row] = await prisma().$queryRaw<(Omit<CategoryStats, "lowest"> & { lowestKobo: number | null; lowestUnit: Unit | null })[]>`
      WITH offers AS (
        SELECT p.id AS product, p."vendorProfileId" AS vendor, s.id AS store, s."offersDelivery",
               COALESCE(sp."priceKobo", p."priceKobo") AS price, p.unit::text AS unit
        FROM products p
        JOIN store_products sp ON sp."productId" = p.id AND sp."inStock"
        JOIN stores s ON s.id = sp."storeId" AND s."isActive"
        JOIN vendor_profiles v ON v.id = p."vendorProfileId"
        JOIN users u ON u.id = v."userId" AND u.status = 'ACTIVE'
        WHERE p."isActive" AND p."categoryId" = ANY(${family}::int[])
      )
      SELECT count(DISTINCT product)::int AS products, count(DISTINCT vendor)::int AS vendors,
             count(DISTINCT store)::int AS stores, count(DISTINCT store) FILTER (WHERE "offersDelivery")::int AS "deliveryStores",
             (SELECT price FROM offers ORDER BY price LIMIT 1)::int AS "lowestKobo",
             (SELECT unit FROM offers ORDER BY price LIMIT 1) AS "lowestUnit"
      FROM offers`;
    const { lowestKobo, lowestUnit, ...rest } = row;
    return { ...rest, lowest: lowestKobo != null && lowestUnit ? { priceKobo: lowestKobo, unit: lowestUnit } : null };
  });
}

/** Vendors with something from this category in stock within reach, nearest store first. */
export async function categoryVendors(family: number[], point: { lat: number; lng: number }, radiusKm = 50, limit = 8) {
  const gen = await cacheGeneration("search:products");
  const key = `category:vendors:${family.join(",")}:${point.lat.toFixed(2)},${point.lng.toFixed(2)}:${radiusKm}:${gen}`;
  return cached(key, 60, () =>
    prisma().$queryRaw<(FeaturedVendor & { distanceKm: number })[]>`
      WITH here AS (SELECT ST_SetSRID(ST_MakePoint(${point.lng}, ${point.lat}), 4326)::geography AS g),
      stocked AS (
        SELECT p."vendorProfileId" AS vendor, count(DISTINCT p.id)::int AS n, MIN(ST_Distance(s.location, here.g)) AS m
        FROM products p
        JOIN store_products sp ON sp."productId" = p.id AND sp."inStock"
        JOIN stores s ON s.id = sp."storeId" AND s."isActive", here
        WHERE p."isActive" AND p."categoryId" = ANY(${family}::int[]) AND ST_DWithin(s.location, here.g, ${radiusKm * 1000})
        GROUP BY p."vendorProfileId"
      )
      SELECT v.id, v."businessName", v."logoKey", v."businessType"::text AS "businessType", u."ratingAvg", u."ratingCount",
        (v."verificationStatus" = 'VERIFIED') AS verified,
        (SELECT l.name || ', ' || st2.name FROM stores st JOIN lgas l ON l.id = st."lgaId" JOIN states st2 ON st2.id = st."stateId"
          WHERE st."vendorProfileId" = v.id AND st."isActive" ORDER BY st."createdAt" LIMIT 1) AS area,
        ARRAY(SELECT c.name FROM products p JOIN material_categories c ON c.id = p."categoryId"
              WHERE p."vendorProfileId" = v.id AND p."isActive" AND p."categoryId" = ANY(${family}::int[])
              GROUP BY c.name ORDER BY count(*) DESC, c.name LIMIT 2) AS categories,
        (SELECT p."imageKeys"[1] FROM products p WHERE p."vendorProfileId" = v.id AND p."isActive"
          AND p."categoryId" = ANY(${family}::int[]) AND cardinality(p."imageKeys") > 0 ORDER BY p."createdAt" DESC LIMIT 1) AS "imageKey",
        stocked.n AS "productCount",
        (SELECT count(*) FROM stores st WHERE st."vendorProfileId" = v.id AND st."isActive")::int AS "storeCount",
        COALESCE((SELECT bool_or(st."offersDelivery") FROM stores st WHERE st."vendorProfileId" = v.id AND st."isActive"), false) AS "offersDelivery",
        GREATEST(1, ROUND(stocked.m / 1000.0))::int AS "distanceKm"
      FROM stocked
      JOIN vendor_profiles v ON v.id = stocked.vendor
      JOIN users u ON u.id = v."userId" AND u.status = 'ACTIVE'
      ORDER BY stocked.m, verified DESC
      LIMIT ${limit}`,
  );
}

/** Available artisans of the given trade who cover the point, for "Need it fitted?". */
export async function fittersFor(tradeName: string, point: { lat: number; lng: number }, limit = 8) {
  const trade = (await getAllTrades()).find((t) => t.name === tradeName);
  if (!trade) return null;
  const { hits, total } = await searchArtisans({ point, tradeId: trade.id, verifiedOnly: false, sort: "nearest", page: 1 });
  return { tradeId: trade.id, hits: hits.slice(0, limit), total };
}
