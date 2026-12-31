import "server-only";
import type { Unit } from "@/lib/units";
import { prisma } from "../db/prisma";
import { cacheGeneration, cached } from "../redis";

/**
 * Listings for the home page storefront. No location needed: verified first,
 * then newest. Cached briefly and invalidated by the same generations as search.
 */

export type FeaturedArtisan = {
  id: string;
  fullName: string;
  avatarKey: string | null;
  coverKey: string | null;
  trade: string;
  rateType: string;
  rateKobo: number | null;
  yearsExperience: number | null;
  verified: boolean;
  area: string | null;
  ratingAvg: number | null;
  ratingCount: number;
};

export type FeaturedProduct = {
  productId: string;
  name: string;
  imageKey: string | null;
  unit: Unit;
  priceKobo: number; // cheapest in-stock price
  vendorName: string;
  vendorVerified: boolean;
  area: string | null; // where the cheapest store is
  storeCount: number;
  offersDelivery: boolean;
};

export type FeaturedContractor = {
  id: string;
  companyName: string;
  logoKey: string | null;
  coverKey: string | null;
  services: string[];
  states: string[];
  yearsExperience: number | null;
  verified: boolean;
  ratingAvg: number | null;
  ratingCount: number;
};

export type FeaturedVendor = {
  id: string;
  businessName: string;
  logoKey: string | null;
  businessType: "RETAILER" | "WHOLESALER" | "MANUFACTURER";
  verified: boolean;
  area: string | null; // first store's "LGA, State"
  categories: string[]; // most-listed categories, up to 2
  imageKey: string | null; // newest product photo, for the card
  productCount: number;
  storeCount: number;
  offersDelivery: boolean;
  ratingAvg: number | null;
  ratingCount: number;
};

async function withGen<T>(name: string, key: string, fn: () => Promise<T>) {
  const gen = await cacheGeneration(name);
  return cached(`featured:${key}:${gen}`, 60, fn);
}

export function featuredArtisans(limit = 8) {
  return withGen("search:artisans", `artisans:${limit}`, () =>
    prisma().$queryRaw<FeaturedArtisan[]>`
      SELECT a.id, u."fullName", u."avatarKey", t.name AS trade, u."ratingAvg", u."ratingCount", a."rateType"::text AS "rateType", a."rateKobo",
        a."yearsExperience", (a."verificationStatus" = 'VERIFIED') AS verified,
        CASE WHEN l.name IS NULL THEN s.name ELSE l.name || ', ' || s.name END AS area,
        (SELECT pi."imageKeys"[1] FROM portfolio_items pi
          WHERE pi."artisanProfileId" = a.id AND cardinality(pi."imageKeys") > 0
          ORDER BY pi."createdAt" DESC LIMIT 1) AS "coverKey"
      FROM artisan_profiles a
      JOIN users u ON u.id = a."userId"
      JOIN trades t ON t.id = a."primaryTradeId"
      LEFT JOIN lgas l ON l.id = u."lgaId"
      LEFT JOIN states s ON s.id = u."stateId"
      WHERE u.status = 'ACTIVE' AND u.role = 'ARTISAN' AND a."isAvailable"
      ORDER BY verified DESC, a."createdAt" DESC
      LIMIT ${limit}`,
  );
}

export function featuredProducts(limit = 8) {
  return withGen("search:products", `products:${limit}`, () =>
    prisma().$queryRaw<FeaturedProduct[]>`
      SELECT "productId", name, "imageKey", unit, "priceKobo", "vendorName", "vendorVerified", area,
        "offersDelivery", "storeCount"
      FROM (
        -- One row per product: its cheapest in-stock store.
        SELECT DISTINCT ON (p.id)
          p.id AS "productId", p.name, p."imageKeys"[1] AS "imageKey", p.unit::text AS unit,
          COALESCE(sp."priceKobo", p."priceKobo") AS "priceKobo",
          v."businessName" AS "vendorName", (v."verificationStatus" = 'VERIFIED') AS "vendorVerified",
          l.name || ', ' || s.name AS area, st."offersDelivery", p."createdAt",
          (SELECT count(*) FROM store_products x JOIN stores xs ON xs.id = x."storeId"
            WHERE x."productId" = p.id AND x."inStock" AND xs."isActive")::int AS "storeCount"
        FROM products p
        JOIN vendor_profiles v ON v.id = p."vendorProfileId"
        JOIN users u ON u.id = v."userId"
        JOIN store_products sp ON sp."productId" = p.id AND sp."inStock"
        JOIN stores st ON st.id = sp."storeId" AND st."isActive"
        JOIN lgas l ON l.id = st."lgaId"
        JOIN states s ON s.id = st."stateId"
        WHERE p."isActive" AND u.status = 'ACTIVE'
        ORDER BY p.id, COALESCE(sp."priceKobo", p."priceKobo") ASC
      ) cheapest
      ORDER BY "vendorVerified" DESC, "createdAt" DESC
      LIMIT ${limit}`,
  );
}

export function featuredContractors(limit = 4) {
  return withGen("search:contractors", `contractors:${limit}`, () =>
    prisma().$queryRaw<FeaturedContractor[]>`
      SELECT c.id, c."companyName", c."logoKey", c."yearsExperience", u."ratingAvg", u."ratingCount",
        (c."verificationStatus" = 'VERIFIED') AS verified,
        ARRAY(SELECT t.name FROM "_ContractorTrades" ct JOIN trades t ON t.id = ct."B"
              WHERE ct."A" = c.id ORDER BY t.name) AS services,
        ARRAY(SELECT st.name FROM states st WHERE st.id = ANY(c."serviceStateIds") ORDER BY st.name) AS states,
        (SELECT pi."imageKeys"[1] FROM portfolio_items pi
          WHERE pi."contractorProfileId" = c.id AND cardinality(pi."imageKeys") > 0
          ORDER BY pi."createdAt" DESC LIMIT 1) AS "coverKey"
      FROM contractor_profiles c
      JOIN users u ON u.id = c."userId"
      WHERE u.status = 'ACTIVE' AND u.role = 'CONTRACTOR'
      ORDER BY verified DESC, c."createdAt" DESC
      LIMIT ${limit}`,
  );
}

/** Artisans per trade (primary trade or listed skill), for the home page category tiles. */
export function artisanCountsByTrade() {
  return withGen("search:artisans", "trade-counts", async () => {
    const rows = await prisma().$queryRaw<{ id: number; n: number }[]>`
      SELECT x.trade_id AS id, COUNT(DISTINCT x.artisan_id)::int AS n
      FROM (
        SELECT a."primaryTradeId" AS trade_id, a.id AS artisan_id FROM artisan_profiles a
        UNION
        SELECT sk."B", sk."A" FROM "_ArtisanSkills" sk
      ) x
      GROUP BY x.trade_id`;
    return Object.fromEntries(rows.map((r) => [r.id, r.n])) as Record<number, number>;
  });
}

/** Products in stock somewhere, per category, for the home page category tiles. */
export function productCountsByCategory() {
  return withGen("search:products", "category-counts", async () => {
    const rows = await prisma().$queryRaw<{ id: number; n: number }[]>`
      SELECT p."categoryId" AS id, COUNT(*)::int AS n
      FROM products p
      WHERE p."isActive" AND EXISTS (SELECT 1 FROM store_products sp WHERE sp."productId" = p.id AND sp."inStock")
      GROUP BY p."categoryId"`;
    return Object.fromEntries(rows.map((r) => [r.id, r.n])) as Record<number, number>;
  });
}

/** Vendors with something in stock at an open store: verified first, then those with the most in stock. */
export function featuredVendors(limit = 8) {
  return withGen("search:products", `vendors:${limit}`, () =>
    prisma().$queryRaw<FeaturedVendor[]>`
      SELECT v.id, v."businessName", v."logoKey", v."businessType"::text AS "businessType", u."ratingAvg", u."ratingCount",
        (v."verificationStatus" = 'VERIFIED') AS verified,
        (SELECT l.name || ', ' || s.name FROM stores st JOIN lgas l ON l.id = st."lgaId" JOIN states s ON s.id = st."stateId"
          WHERE st."vendorProfileId" = v.id AND st."isActive" ORDER BY st."createdAt" LIMIT 1) AS area,
        ARRAY(SELECT c.name FROM products p JOIN material_categories c ON c.id = p."categoryId"
              WHERE p."vendorProfileId" = v.id AND p."isActive"
              GROUP BY c.name ORDER BY count(*) DESC, c.name LIMIT 2) AS categories,
        (SELECT p."imageKeys"[1] FROM products p WHERE p."vendorProfileId" = v.id AND p."isActive"
          AND cardinality(p."imageKeys") > 0 ORDER BY p."createdAt" DESC LIMIT 1) AS "imageKey",
        (SELECT count(DISTINCT p.id) FROM products p
          JOIN store_products sp ON sp."productId" = p.id AND sp."inStock"
          JOIN stores st ON st.id = sp."storeId" AND st."isActive"
          WHERE p."vendorProfileId" = v.id AND p."isActive")::int AS "productCount",
        (SELECT count(*) FROM stores st WHERE st."vendorProfileId" = v.id AND st."isActive")::int AS "storeCount",
        COALESCE((SELECT bool_or(st."offersDelivery") FROM stores st
          WHERE st."vendorProfileId" = v.id AND st."isActive"), false) AS "offersDelivery"
      FROM vendor_profiles v
      JOIN users u ON u.id = v."userId"
      WHERE u.status = 'ACTIVE' AND u.role = 'VENDOR'
        AND EXISTS (SELECT 1 FROM products p
          JOIN store_products sp ON sp."productId" = p.id AND sp."inStock"
          JOIN stores st ON st.id = sp."storeId" AND st."isActive"
          WHERE p."vendorProfileId" = v.id AND p."isActive")
      ORDER BY verified DESC, "productCount" DESC, v."createdAt" DESC
      LIMIT ${limit}`,
  );
}
