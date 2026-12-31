import "server-only";
import Link from "next/link";
import { ArrowRight, BadgeCheck, BriefcaseBusiness, Star, Users } from "lucide-react";
import { CategoryHero, ShelfHead, TipCards, type HeroFact } from "./category-hero";
import { ListingGrid, ProductTile } from "./listing-cards";
import { cx } from "./ui";
import { formatKobo } from "@/lib/money";
import { artisanSearchHref, contractorSearchHref, locationHref, searchHref, type SearchLocation } from "@/lib/search-params";
import { HIRING_TIPS, tradeInfo } from "@/lib/trades";
import { prisma } from "@/server/db/prisma";
import { resolvePoint } from "@/server/lookups";
import { tradeContext, tradeMaterials, tradeStats } from "@/server/search/trade-page";

type Kind = "artisans" | "contractors";
/** Only the trade and the location carry over between trade pages; other filters reset. */
type Query = SearchLocation & { tradeId: number | null };

export const SHORT_NAMES: Record<string, string> = {
  "Bricklaying & Masonry": "Masonry",
  "Welding & Fabrication": "Welding",
  "Concrete & Plastering": "Plastering",
  "Interior Decoration": "Interior decor",
  "Aluminium Windows & Doors": "Aluminium works",
  "Electrical Installation": "Electrical",
  "AC & Refrigeration": "AC repair",
  "Borehole Drilling": "Borehole",
  "CCTV & Security Installation": "CCTV",
};
export const shortName = (name: string) => SHORT_NAMES[name] ?? name;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const loc = (q: SearchLocation) => ({ lat: q.lat, lng: q.lng, lgaId: q.lgaId });

export function tradeHref(kind: Kind, q: SearchLocation, tradeId: number) {
  const next = { ...loc(q), tradeId };
  return kind === "artisans" ? artisanSearchHref(next) : contractorSearchHref(next);
}

/** "Surulere" for an LGA, "you" for a GPS point, null with no location. */
export async function areaName(q: SearchLocation) {
  if (q.lgaId) {
    const lga = await prisma().lga.findUnique({ where: { id: q.lgaId }, select: { name: true } });
    return lga?.name ?? null;
  }
  return q.lat != null ? "you" : null;
}

/**
 * Header for a trade's page (/artisans?trade=9, /contractors?trade=9).
 * Renders `fallback` (the plain page title) when no trade is chosen.
 */
export async function TradeHeader({ kind, query, fallback }: { kind: Kind; query: Query; fallback: React.ReactNode }) {
  const ctx = query.tradeId ? await tradeContext(query.tradeId) : null;
  if (!ctx) return fallback;
  const [stats, area] = await Promise.all([tradeStats(ctx.family), areaName(query)]);
  const info = tradeInfo(ctx.name);
  const isGroup = !ctx.group;
  const pros = isGroup ? `${ctx.name.toLowerCase()} pros` : info.pros;
  const near = area ? ` near ${area}` : "";

  const facts = [
    stats.artisans > 0 && { icon: Users, text: `${stats.artisans} ${stats.artisans === 1 ? "artisan" : "artisans"} nationwide` },
    stats.contractors > 0 && { icon: BriefcaseBusiness, text: `${stats.contractors} ${stats.contractors === 1 ? "contractor" : "contractors"} nationwide` },
    stats.verified > 0 && { icon: BadgeCheck, text: `${stats.verified} verified` },
    stats.ratingAvg != null && { icon: Star, star: true, text: `${stats.ratingAvg.toFixed(1)} average · ${stats.reviews} ${stats.reviews === 1 ? "review" : "reviews"}` },
    kind === "artisans" && stats.minDayRateKobo != null && { icon: null, text: `Day rates from ${formatKobo(stats.minDayRateKobo)}` },
  ].filter(Boolean) as HeroFact[];

  return (
    <CategoryHero
      crumbs={[
        { href: "/", label: "Home" },
        { href: locationHref(kind === "artisans" ? "/artisans" : "/contractors", query), label: kind === "artisans" ? "Artisans" : "Contractors" },
        ...(ctx.group ? [{ href: tradeHref(kind, query, ctx.group.id), label: ctx.group.name }] : []),
        { label: shortName(ctx.name) },
      ]}
      icon={ctx.name}
      eyebrow={ctx.group?.name ?? "Skills"}
      title={kind === "artisans" ? `${cap(pros)}${near}` : `${shortName(ctx.name)} contractors${near}`}
      blurb={isGroup ? `Every ${ctx.name.toLowerCase()} trade in one place. Pick one below to narrow it down.` : info.blurb}
      facts={facts}
      aside={
        <div role="tablist" aria-label="Who to hire" className="inline-flex border border-line bg-sand/60 p-0.5">
          {(
            [
              ["artisans", "Artisans", stats.artisans],
              ["contractors", "Contractors", stats.contractors],
            ] as const
          ).map(([k, name, n]) => (
            <Link
              key={k}
              role="tab"
              aria-selected={kind === k}
              href={tradeHref(k, query, ctx.id)}
              className={cx("px-3 py-1.5 text-[13px] font-semibold whitespace-nowrap", kind === k ? "bg-ink text-white" : "text-stone-600 hover:text-ink")}
            >
              {name} <span className={kind === k ? "text-white/60" : "text-stone-400"}>{n}</span>
            </Link>
          ))}
        </div>
      }
      chips={ctx.related.map((t) => ({
        href: tradeHref(kind, query, t.id),
        name: t.name,
        label: shortName(t.name),
        count: kind === "artisans" ? t.count : undefined,
        active: t.id === ctx.id,
      }))}
    />
  );
}

/** Below the results: post-a-job prompt, materials for the trade nearby, hiring tips. */
export async function TradeExtras({ query }: { kind: Kind; query: Query }) {
  const ctx = query.tradeId ? await tradeContext(query.tradeId) : null;
  if (!ctx) return null;
  const info = tradeInfo(ctx.name);
  const pros = ctx.group ? info.pros : `${ctx.name.toLowerCase()} pros`;
  const point = await resolvePoint(query);
  const materials = point && ctx.group ? await tradeMaterials(info.materials, point) : null;

  return (
    <div className="mt-10 space-y-10">
      <section className="flex flex-col gap-4 bg-ink p-5 text-white sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <h2 className="font-display text-lg font-bold sm:text-xl">Not sure who to pick?</h2>
          <p className="mt-1 max-w-xl text-sm text-stone-300">
            Post your job once. {cap(pros)} who work in your area get an alert and message you, so you can compare before you book.
          </p>
        </div>
        <Link href={`/jobs/new?trade=${ctx.id}`} className="btn shrink-0">
          Post a {shortName(ctx.name).toLowerCase()} job <ArrowRight className="h-4 w-4" />
        </Link>
      </section>

      {materials && materials.hits.length > 0 && (
        <section>
          <ShelfHead
            eyebrow="Shop nearby"
            title={`Materials for ${shortName(ctx.name).toLowerCase()}`}
            link={{ href: searchHref({ ...loc(query), categoryId: materials.categories[0].id }), label: `Shop ${materials.categories[0].name.toLowerCase()}` }}
          />
          <div className="mt-3">
            <ListingGrid layout="row">
              {materials.hits.map((h) => (
                <ProductTile key={h.productId} href={locationHref(`/products/${h.productId}`, query)} p={{ ...h, place: h.storeName, moreStores: h.otherStores }} />
              ))}
            </ListingGrid>
          </div>
        </section>
      )}

      <TipCards title="Before you hire" tips={HIRING_TIPS} />
    </div>
  );
}
