import "server-only";
import { createHash } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import type { Unit } from "@/lib/units";
import { prisma } from "../db/prisma";
import type { LatLng } from "../db/geo";
import { getAllCategories, withDescendants } from "../lookups";
import { cacheGeneration, cached } from "../redis";

export type ProductSearchParams = {
  point: LatLng;
  radiusKm: number;
  q?: string;
  categoryId?: number;
  sort: "nearest" | "cheapest";
  page: number;
};

export type ProductHit = {
  productId: string;
  name: string;
  brand: string | null;
  unit: Unit;
  imageKey: string | null;
  category: string;
  priceKobo: number;
  storeId: string;
  storeName: string;
  storeAddress: string;
  storePhone: string | null;
  offersDelivery: boolean;
  vendorName: string;
  vendorVerified: boolean;
  distanceKm: number;
  storeLat: number;
  storeLng: number;
  otherStores: number; // how many other nearby stores also have it in stock
};

export const PAGE_SIZE = 20;

/** Escape % and _ so user input is matched literally inside ILIKE. */
const likePattern = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

/**
 * In-stock products near a point. One row per product: its nearest store
 * that has it in stock, with that store's price.
 */
export async function searchProducts(p: ProductSearchParams): Promise<{ hits: ProductHit[]; total: number }> {
  const key = createHash("sha1").update(JSON.stringify(p)).digest("hex");
  const gen = await cacheGeneration("search:products");
  return cached(`search:products:${gen}:${key}`, 60, () => runSearch(p));
}

async function runSearch(p: ProductSearchParams) {
  const point = Prisma.sql`ST_SetSRID(ST_MakePoint(${p.point.lng}, ${p.point.lat}), 4326)::geography`;
  const q = p.q?.trim();

  const categoryIds = p.categoryId ? withDescendants(await getAllCategories(), p.categoryId) : null;

  const filters: Prisma.Sql[] = [
    Prisma.sql`p."isActive" AND s."isActive" AND sp."inStock" AND u.status = 'ACTIVE'`,
    Prisma.sql`ST_DWithin(s.location, ${point}, ${p.radiusKm * 1000})`,
  ];
  if (q) {
    const pattern = likePattern(q);
    filters.push(Prisma.sql`(p.name ILIKE ${pattern} OR p.brand ILIKE ${pattern})`);
  }
  if (categoryIds) filters.push(Prisma.sql`p."categoryId" = ANY(${categoryIds}::int[])`);

  const orderBy =
    p.sort === "cheapest"
      ? Prisma.sql`"priceKobo" ASC, "distanceKm" ASC`
      : Prisma.sql`"distanceKm" ASC, "priceKobo" ASC`;

  const rows = await prisma().$queryRaw<(ProductHit & { total: number })[]>`
    WITH offers AS (
      SELECT
        p.id                                   AS "productId",
        p.name, p.brand, p.unit::text          AS unit,
        p."imageKeys"[1]                       AS "imageKey",
        c.name                                 AS category,
        COALESCE(sp."priceKobo", p."priceKobo") AS "priceKobo",
        s.id AS "storeId", s.name AS "storeName", s.address AS "storeAddress",
        s.phone AS "storePhone", s."offersDelivery",
        v."businessName"                       AS "vendorName",
        (v."verificationStatus" = 'VERIFIED')  AS "vendorVerified",
        ST_Distance(s.location, ${point}) / 1000.0 AS "distanceKm",
        ST_Y(s.location::geometry) AS "storeLat", ST_X(s.location::geometry) AS "storeLng",
        count(*) OVER (PARTITION BY p.id) - 1  AS "otherStores"
      FROM products p
      JOIN store_products sp ON sp."productId" = p.id
      JOIN stores s           ON s.id = sp."storeId"
      JOIN material_categories c ON c.id = p."categoryId"
      JOIN vendor_profiles v  ON v.id = p."vendorProfileId"
      JOIN users u            ON u.id = v."userId"
      WHERE ${Prisma.join(filters, " AND ")}
    ),
    nearest AS (
      SELECT DISTINCT ON ("productId") * FROM offers ORDER BY "productId", "distanceKm"
    )
    SELECT *, (count(*) OVER ())::int AS total
    FROM nearest
    ORDER BY ${orderBy}
    LIMIT ${PAGE_SIZE} OFFSET ${(p.page - 1) * PAGE_SIZE}`;

  const total = rows[0]?.total ?? 0;
  for (const row of rows) delete (row as Partial<typeof row>).total;
  return {
    total,
    hits: rows.map((row) => ({
      ...row,
      distanceKm: Number(row.distanceKm),
      storeLat: Number(row.storeLat),
      storeLng: Number(row.storeLng),
      otherStores: Number(row.otherStores),
    })) as ProductHit[],
  };
}

export type ProductStoreOffer = {
  storeId: string;
  storeName: string;
  address: string;
  phone: string | null;
  offersDelivery: boolean;
  deliveryRadiusKm: number | null;
  inStock: boolean;
  priceKobo: number;
  lat: number;
  lng: number;
  distanceKm: number | null;
};

/** Every active store carrying a product, nearest first when a point is given. */
export async function productStores(productId: string, point: LatLng | null): Promise<ProductStoreOffer[]> {
  const distance = point
    ? Prisma.sql`ST_Distance(s.location, ST_SetSRID(ST_MakePoint(${point.lng}, ${point.lat}), 4326)::geography) / 1000.0`
    : Prisma.sql`NULL::float8`;

  const rows = await prisma().$queryRaw<ProductStoreOffer[]>`
    SELECT s.id AS "storeId", s.name AS "storeName", s.address, s.phone,
           s."offersDelivery", s."deliveryRadiusKm", sp."inStock",
           COALESCE(sp."priceKobo", p."priceKobo") AS "priceKobo",
           ST_Y(s.location::geometry) AS lat, ST_X(s.location::geometry) AS lng,
           ${distance} AS "distanceKm"
    FROM store_products sp
    JOIN stores s   ON s.id = sp."storeId"
    JOIN products p ON p.id = sp."productId"
    WHERE sp."productId" = ${productId} AND s."isActive"
    ORDER BY sp."inStock" DESC, "distanceKm" ASC NULLS LAST, s.name`;

  return rows.map((r) => ({ ...r, distanceKm: r.distanceKm == null ? null : Number(r.distanceKm) }));
}
