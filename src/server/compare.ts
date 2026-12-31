import "server-only";
import { Prisma } from "@/generated/prisma/client";
import type { Unit } from "@/lib/units";
import { prisma } from "./db/prisma";
import type { LatLng } from "./db/geo";

const MAX = 4;
const ID = /^[a-z0-9_-]{1,40}$/i;

/** "a,b,c" from the URL → at most 4 well-formed, unique ids. */
export function parseIds(raw: string | string[] | undefined): string[] {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return [...new Set((v ?? "").split(",").map((s) => s.trim()).filter((s) => ID.test(s)))].slice(0, MAX);
}

const geo = (point: LatLng) => Prisma.sql`ST_SetSRID(ST_MakePoint(${point.lng}, ${point.lat}), 4326)::geography`;

export type CompareProduct = {
  id: string;
  name: string;
  brand: string | null;
  unit: Unit;
  category: string;
  imageKey: string | null;
  vendorId: string;
  vendorName: string;
  vendorVerified: boolean;
  ratingAvg: number | null;
  ratingCount: number;
  /** Lowest in-stock price across the vendor's stores; null when out of stock everywhere. */
  priceKobo: number | null;
  listPriceKobo: number;
  storesInStock: number;
  delivers: boolean;
  nearestStore: string | null;
  distanceKm: number | null;
};

/** Products side by side: best in-stock price, nearest store, delivery and the seller's rating. */
export async function compareProducts(ids: string[], point: LatLng | null): Promise<CompareProduct[]> {
  if (!ids.length) return [];
  const distance = point ? Prisma.sql`ST_Distance(s.location, ${geo(point)}) / 1000.0` : Prisma.sql`NULL::float8`;
  const rows = await prisma().$queryRaw<CompareProduct[]>`
    SELECT p.id, p.name, p.brand, p.unit::text AS unit, c.name AS category, p."imageKeys"[1] AS "imageKey",
           v.id AS "vendorId", v."businessName" AS "vendorName", (v."verificationStatus" = 'VERIFIED') AS "vendorVerified",
           u."ratingAvg", u."ratingCount", p."priceKobo" AS "listPriceKobo",
           best.price AS "priceKobo", COALESCE(best.n, 0)::int AS "storesInStock", COALESCE(best.delivers, false) AS delivers,
           near.name AS "nearestStore", near.km AS "distanceKm"
    FROM products p
    JOIN material_categories c ON c.id = p."categoryId"
    JOIN vendor_profiles v ON v.id = p."vendorProfileId"
    JOIN users u ON u.id = v."userId" AND u.status = 'ACTIVE'
    LEFT JOIN LATERAL (
      SELECT MIN(COALESCE(sp."priceKobo", p."priceKobo"))::int AS price, count(*)::int AS n, bool_or(s."offersDelivery") AS delivers
      FROM store_products sp JOIN stores s ON s.id = sp."storeId" AND s."isActive"
      WHERE sp."productId" = p.id AND sp."inStock") best ON true
    LEFT JOIN LATERAL (
      SELECT s.name, ${distance} AS km
      FROM store_products sp JOIN stores s ON s.id = sp."storeId" AND s."isActive"
      WHERE sp."productId" = p.id AND sp."inStock"
      ORDER BY km ASC NULLS LAST LIMIT 1) near ON true
    WHERE p.id = ANY(${ids}) AND p."isActive"`;
  const byId = new Map(rows.map((r) => [r.id, { ...r, distanceKm: r.distanceKm == null ? null : Number(r.distanceKm) }]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

export type CompareArtisan = {
  id: string;
  userId: string;
  fullName: string;
  avatarKey: string | null;
  trade: string;
  skills: string[];
  rateType: string;
  rateKobo: number | null;
  yearsExperience: number | null;
  verified: boolean;
  available: boolean;
  ratingAvg: number | null;
  ratingCount: number;
  completedJobs: number;
  portfolioCount: number;
  area: string | null;
  serviceRadiusKm: number;
  distanceKm: number | null;
};

/** Artisans side by side: rate, rating, jobs done on Xera, experience and whether they cover the visitor's area. */
export async function compareArtisans(ids: string[], point: LatLng | null): Promise<CompareArtisan[]> {
  if (!ids.length) return [];
  const distance = point
    ? Prisma.sql`GREATEST(1, ROUND(ST_Distance(a.location, ${geo(point)}) / 1000.0))::int`
    : Prisma.sql`NULL::int`;
  const rows = await prisma().$queryRaw<CompareArtisan[]>`
    SELECT a.id, u.id AS "userId", u."fullName", u."avatarKey", t.name AS trade,
           ARRAY(SELECT st.name FROM "_ArtisanSkills" sk JOIN trades st ON st.id = sk."B" WHERE sk."A" = a.id ORDER BY st.name) AS skills,
           a."rateType"::text AS "rateType", a."rateKobo", a."yearsExperience",
           (a."verificationStatus" = 'VERIFIED') AS verified, a."isAvailable" AS available,
           u."ratingAvg", u."ratingCount",
           (SELECT count(*) FROM bookings b WHERE b."providerId" = u.id AND b.status = 'COMPLETED')::int AS "completedJobs",
           (SELECT count(*) FROM portfolio_items pi WHERE pi."artisanProfileId" = a.id)::int AS "portfolioCount",
           CASE WHEN l.name IS NULL THEN s.name ELSE l.name || ', ' || s.name END AS area,
           a."serviceRadiusKm", ${distance} AS "distanceKm"
    FROM artisan_profiles a
    JOIN users u  ON u.id = a."userId" AND u.status = 'ACTIVE'
    JOIN trades t ON t.id = a."primaryTradeId"
    LEFT JOIN lgas l   ON l.id = u."lgaId"
    LEFT JOIN states s ON s.id = u."stateId"
    WHERE a.id = ANY(${ids})`;
  const byId = new Map(rows.map((r) => [r.id, r]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

export type PriceOffer = {
  id: string;
  name: string;
  brand: string | null;
  vendorName: string;
  vendorVerified: boolean;
  priceKobo: number;
  storesInStock: number;
  delivers: boolean;
  nearestStore: string | null;
  distanceKm: number | null;
};

/** Within this distance when the visitor's area is known; nationwide otherwise. */
export const OFFER_RADIUS_KM = 50;

/**
 * Same category, same unit, in stock: this product and its alternatives from
 * every seller, cheapest first. Includes the product itself so the page can
 * show where it ranks.
 */
export async function priceOffers(productId: string, point: LatLng | null, limit = 8): Promise<PriceOffer[]> {
  const distance = point ? Prisma.sql`ST_Distance(s.location, ${geo(point)}) / 1000.0` : Prisma.sql`NULL::float8`;
  const near = point ? Prisma.sql`AND ST_DWithin(s.location, ${geo(point)}, ${OFFER_RADIUS_KM * 1000})` : Prisma.empty;
  const rows = await prisma().$queryRaw<PriceOffer[]>`
    WITH me AS (SELECT "categoryId", unit FROM products WHERE id = ${productId})
    SELECT p.id, p.name, p.brand, v."businessName" AS "vendorName", (v."verificationStatus" = 'VERIFIED') AS "vendorVerified",
           o.price AS "priceKobo", o.n AS "storesInStock", o.delivers, o.nearest AS "nearestStore", o.km AS "distanceKm"
    FROM products p
    JOIN me ON me."categoryId" = p."categoryId" AND me.unit = p.unit
    JOIN vendor_profiles v ON v.id = p."vendorProfileId"
    JOIN users u ON u.id = v."userId" AND u.status = 'ACTIVE'
    JOIN LATERAL (
      SELECT MIN(COALESCE(sp."priceKobo", p."priceKobo"))::int AS price, count(*)::int AS n,
             bool_or(s."offersDelivery") AS delivers,
             (array_agg(s.name ORDER BY ${distance} ASC NULLS LAST))[1] AS nearest,
             MIN(${distance}) AS km
      FROM store_products sp JOIN stores s ON s.id = sp."storeId" AND s."isActive"
      WHERE sp."productId" = p.id AND sp."inStock" ${near}) o ON o.n > 0
    WHERE p."isActive"
    ORDER BY o.price ASC, o.km ASC NULLS LAST
    LIMIT ${limit}`;
  return rows.map((r) => ({ ...r, distanceKm: r.distanceKm == null ? null : Number(r.distanceKm) }));
}
