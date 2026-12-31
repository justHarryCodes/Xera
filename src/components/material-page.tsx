import "server-only";
import Link from "next/link";
import { Package, Store, Truck, Wrench } from "lucide-react";
import { CategoryHero, ShelfHead, TipCards, type HeroFact } from "./category-hero";
import { ArtisanTile, ListingGrid, VendorTile } from "./listing-cards";
import { formatKobo } from "@/lib/money";
import { BUYING_TIPS, materialInfo } from "@/lib/materials";
import { artisanSearchHref, locationHref, searchHref, type SearchQuery } from "@/lib/search-params";
import { TRADE_INFO } from "@/lib/trades";
import { UNITS } from "@/lib/units";
import { resolvePoint } from "@/server/lookups";
import { categoryContext, categoryStats, categoryVendors, fittersFor } from "@/server/search/material-page";
import { areaName, shortName } from "./trade-page";

/** Category and location carry over between category pages; search text and sort reset. */
type Query = Pick<SearchQuery, "lat" | "lng" | "lgaId" | "categoryId" | "radiusKm">;
const loc = (q: Query) => ({ lat: q.lat, lng: q.lng, lgaId: q.lgaId });
const categoryHref = (q: Query, categoryId: number) => searchHref({ ...loc(q), radiusKm: q.radiusKm, categoryId });

/**
 * Header for a material category (/search?category=12). Renders `fallback`
 * (the plain page title) when no category is chosen.
 */
export async function MaterialHeader({ query, fallback }: { query: Query; fallback: React.ReactNode }) {
  const ctx = query.categoryId ? await categoryContext(query.categoryId) : null;
  if (!ctx) return fallback;
  const [stats, area] = await Promise.all([categoryStats(ctx.family), areaName(query)]);
  const info = materialInfo(ctx.name, ctx.parent?.name ?? null);
  const pros = info.trade ? TRADE_INFO[info.trade]?.pros : null;

  const facts = [
    stats.products > 0 && { icon: Package, text: `${stats.products} ${stats.products === 1 ? "product" : "products"} in stock` },
    stats.vendors > 0 && { icon: Store, text: `${stats.vendors} ${stats.vendors === 1 ? "vendor" : "vendors"} · ${stats.stores} ${stats.stores === 1 ? "store" : "stores"}` },
    stats.deliveryStores > 0 && { icon: Truck, text: `${stats.deliveryStores} ${stats.deliveryStores === 1 ? "store delivers" : "stores deliver"}` },
    stats.lowest && { icon: null, text: `From ${formatKobo(stats.lowest.priceKobo)} / ${UNITS[stats.lowest.unit].per}` },
  ].filter(Boolean) as HeroFact[];

  return (
    <CategoryHero
      crumbs={[
        { href: "/", label: "Home" },
        { href: locationHref("/search", query), label: "Materials" },
        ...(ctx.parent ? [{ href: categoryHref(query, ctx.parent.id), label: ctx.parent.name }] : []),
        { label: ctx.name },
      ]}
      icon={ctx.name}
      eyebrow={ctx.parent?.name ?? "Materials"}
      title={`${ctx.name}${ctx.parent ? "" : " materials"}${area ? ` near ${area}` : ""}`}
      blurb={info.blurb}
      facts={facts}
      aside={
        info.trade && pros && (
          <FitLink query={query} trade={info.trade} label={info.fit ?? `Find ${pros}`} />
        )
      }
      chips={ctx.related.map((c) => ({
        href: categoryHref(query, c.id),
        name: c.name,
        label: c.id === ctx.id && ctx.related[0]?.id === ctx.id && ctx.related.length > 1 ? `All ${c.name.toLowerCase()}` : c.name,
        count: c.count,
        active: c.id === ctx.id,
      }))}
    />
  );
}

async function FitLink({ query, trade, label }: { query: Query; trade: string; label: string }) {
  const point = await resolvePoint(query);
  const fit = point ? await fittersFor(trade, point, 1) : null;
  if (!fit || fit.total === 0) return null;
  return (
    <Link href={artisanSearchHref({ ...loc(query), tradeId: fit.tradeId })} className="btn-outline btn-sm whitespace-nowrap">
      <Wrench className="h-4 w-4" /> {label}
    </Link>
  );
}

/** Below the results: pros who fit it, vendors that stock it nearby, buying tips. */
export async function MaterialExtras({ query }: { query: Query }) {
  const ctx = query.categoryId ? await categoryContext(query.categoryId) : null;
  if (!ctx) return null;
  const info = materialInfo(ctx.name, ctx.parent?.name ?? null);
  const point = await resolvePoint(query);
  const vendorRadius = Math.max(query.radiusKm, 50);
  const [vendors, fitters] = point
    ? await Promise.all([categoryVendors(ctx.family, point, vendorRadius), info.trade ? fittersFor(info.trade, point) : null])
    : [[], null];
  const pros = info.trade ? TRADE_INFO[info.trade]?.pros ?? "pros" : "pros";

  return (
    <div className="mt-10 space-y-10">
      {vendors.length > 0 && (
        <section>
          <ShelfHead eyebrow={`Stores within ${vendorRadius} km`} title={`Who sells ${ctx.name.toLowerCase()}`} />
          <div className="mt-3">
            <ListingGrid layout="row">
              {vendors.map((v) => (
                <VendorTile key={v.id} v={{ ...v, area: `${v.distanceKm} km away${v.area ? ` · ${v.area.split(",")[0]}` : ""}` }} href={`/vendors/${v.id}`} />
              ))}
            </ListingGrid>
          </div>
        </section>
      )}

      {fitters && fitters.hits.length > 0 && (
        <section>
          <ShelfHead
            eyebrow="Need it fitted?"
            title={`${pros.charAt(0).toUpperCase()}${pros.slice(1)} near you`}
            link={{ href: artisanSearchHref({ ...loc(query), tradeId: fitters.tradeId }), label: `See all ${fitters.total}` }}
          />
          <div className="mt-3">
            <ListingGrid layout="row">
              {fitters.hits.map((a) => (
                <ArtisanTile key={a.id} a={a} href={locationHref(`/artisans/${a.id}`, query)} />
              ))}
            </ListingGrid>
          </div>
        </section>
      )}

      {fitters && fitters.hits.length === 0 && info.trade && (
        <section className="flex flex-col gap-3 border border-line bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-base font-bold sm:text-lg">Need it fitted?</h2>
            <p className="mt-0.5 text-sm text-stone-600">No {pros} listed near you yet. Post the job and we&apos;ll alert any who cover your area.</p>
          </div>
          <Link href={`/jobs/new?trade=${fitters.tradeId}`} className="btn btn-sm shrink-0">Post a {shortName(info.trade).toLowerCase()} job</Link>
        </section>
      )}

      <TipCards title="Before you buy" tips={BUYING_TIPS} />
    </div>
  );
}
