import "server-only";
import type { WatchSource } from "@/generated/prisma/enums";
import { formatKobo } from "@/lib/money";
import { prisma } from "./db/prisma";
import { notifyMany, type NotifyInput } from "./notifications";

/** Cheaper-nearby alerts only for stores this close to the watcher's LGA. */
export const NEARBY_KM = 25;
/** …and only when at least this much cheaper, so tiny differences don't nag. */
export const MIN_SAVING = 0.05;

/** Lowest in-stock price across the product's active stores, or null if it isn't in stock anywhere. */
export async function effectivePrice(productId: string): Promise<number | null> {
  const [row] = await prisma().$queryRaw<{ price: number | null }[]>`
    SELECT MIN(COALESCE(sp."priceKobo", p."priceKobo"))::int AS price
    FROM products p
    JOIN store_products sp ON sp."productId" = p.id AND sp."inStock"
    JOIN stores s ON s.id = sp."storeId" AND s."isActive"
    WHERE p.id = ${productId} AND p."isActive"`;
  return row?.price ?? null;
}

/** Remember that a user looked at (or saved) a product, at today's price. */
export async function watchProduct(userId: string, productId: string, source: WatchSource) {
  const price = await effectivePrice(productId);
  if (price == null) return;
  await prisma().productWatch.upsert({
    where: { userId_productId: { userId, productId } },
    create: { userId, productId, source, lastPriceKobo: price },
    // Viewing never downgrades a save.
    update: { lastPriceKobo: price, ...(source === "SAVED" ? { source } : {}) },
  });
}

export async function unwatchProduct(userId: string, productId: string) {
  await prisma().productWatch.deleteMany({ where: { userId, productId } });
}

export async function isSaved(userId: string, productId: string) {
  const w = await prisma().productWatch.findUnique({ where: { userId_productId: { userId, productId } }, select: { source: true } });
  return w?.source === "SAVED";
}

/** Saved items for the /saved page, with today's price next to the price when saved. */
export async function savedProducts(userId: string) {
  const rows = await prisma().productWatch.findMany({
    where: { userId, source: "SAVED" },
    orderBy: { createdAt: "desc" },
    select: {
      lastPriceKobo: true,
      product: { select: { id: true, name: true, brand: true, unit: true, imageKeys: true, vendor: { select: { businessName: true } } } },
    },
  });
  return Promise.all(rows.map(async (r) => ({ ...r, price: await effectivePrice(r.product.id) })));
}

/**
 * Run after a vendor saves a product. `before` is its lowest price before the
 * edit (null for a new product). Sends:
 *  - price drop: to everyone watching this product who last saw a higher price;
 *  - cheaper nearby: to people watching a similar product (same category and
 *    unit, another vendor) at a price at least 5% higher, who live within
 *    25 km of a store that stocks this one.
 */
export async function productPriceAlerts(productId: string, before: number | null) {
  const price = await effectivePrice(productId);
  if (price == null) return;
  const product = await prisma().product.findUnique({
    where: { id: productId },
    select: { name: true, unit: true, categoryId: true, vendorProfileId: true, vendor: { select: { businessName: true, userId: true } } },
  });
  if (!product) return;
  const href = `/products/${productId}`;
  const out: NotifyInput[] = [];

  if (before != null && price < before) {
    const watchers = await prisma().productWatch.findMany({
      where: { productId, lastPriceKobo: { gt: price }, userId: { not: product.vendor.userId } },
      select: { userId: true, lastPriceKobo: true },
    });
    for (const w of watchers) {
      out.push({
        userId: w.userId,
        kind: "PRICE_DROP",
        title: `Price drop: ${product.name}`,
        body: `Now ${formatKobo(price)} (was ${formatKobo(w.lastPriceKobo)}) at ${product.vendor.businessName}`,
        href,
        dedupeKey: `drop:${productId}`,
        email: {
          subject: `Price drop: ${product.name}`,
          label: "View product",
          lines: [`${product.name} at ${product.vendor.businessName} is now ${formatKobo(price)}, down from ${formatKobo(w.lastPriceKobo)}.`],
        },
      });
    }
    // Their reference point is now the new price, so the next alert is for a further drop.
    await prisma().productWatch.updateMany({ where: { productId, lastPriceKobo: { gt: price } }, data: { lastPriceKobo: price } });
  }

  if (before == null || price < before) {
    const threshold = Math.ceil(price * (1 + MIN_SAVING));
    const rows = await prisma().$queryRaw<{ userId: string; watchedName: string; watchedPrice: number; km: number }[]>`
      SELECT DISTINCT ON (w."userId") w."userId", wp.name AS "watchedName", w."lastPriceKobo" AS "watchedPrice",
        GREATEST(1, ROUND(near.m / 1000.0))::int AS km
      FROM product_watches w
      JOIN products wp ON wp.id = w."productId"
      JOIN users u ON u.id = w."userId" AND u.status = 'ACTIVE'
      JOIN lgas l ON l.id = u."lgaId"
      CROSS JOIN LATERAL (
        SELECT MIN(ST_Distance(s.location, ST_SetSRID(ST_MakePoint(l.lng, l.lat), 4326)::geography)) AS m
        FROM store_products sp JOIN stores s ON s.id = sp."storeId" AND s."isActive"
        WHERE sp."productId" = ${productId} AND sp."inStock"
      ) near
      WHERE wp."categoryId" = ${product.categoryId}
        AND wp.unit::text = ${product.unit}
        AND wp."vendorProfileId" <> ${product.vendorProfileId}
        AND w."lastPriceKobo" >= ${threshold}
        AND u.id <> ${product.vendor.userId}
        AND near.m <= ${NEARBY_KM * 1000}
      ORDER BY w."userId", w."lastPriceKobo" DESC
      LIMIT 500`;
    for (const r of rows) {
      out.push({
        userId: r.userId,
        kind: "CHEAPER_NEARBY",
        title: `Cheaper near you: ${product.name}`,
        body: `${formatKobo(price)} at ${product.vendor.businessName}, about ${r.km} km away. You looked at ${r.watchedName} for ${formatKobo(r.watchedPrice)}.`,
        href,
        dedupeKey: `cheaper:${productId}`,
        email: {
          subject: `Cheaper near you: ${product.name}`,
          label: "View product",
          lines: [
            `${product.name} is ${formatKobo(price)} at ${product.vendor.businessName}, about ${r.km} km from you.`,
            `You looked at ${r.watchedName} for ${formatKobo(r.watchedPrice)}.`,
          ],
        },
      });
    }
  }
  await notifyMany(out);
}
