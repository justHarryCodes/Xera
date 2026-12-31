/* eslint-disable react/jsx-key -- row cells and headers are positional arrays; <Table>/<Row> key them by column index. */
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { BadgeCheck, CalendarCheck, Package, Scale, Star, Truck } from "lucide-react";
import { cx, Avatar } from "@/components/ui";
import { formatDistance } from "@/lib/contact";
import { formatKobo } from "@/lib/money";
import { rateParts, type RateType } from "@/lib/rates";
import { artisanSearchHref, locationHref, parseLocation, searchHref, type SearchLocation } from "@/lib/search-params";
import { UNITS } from "@/lib/units";
import { compareArtisans, compareProducts, parseIds, type CompareArtisan, type CompareProduct } from "@/server/compare";
import { resolvePoint } from "@/server/lookups";
import { publicUrl } from "@/server/storage/r2";
import { CompareSync, RemoveColumn } from "./compare-controls";

export const metadata: Metadata = {
  title: "Compare",
  description: "Compare prices between vendors and rates between artisans, side by side.",
};

export default function ComparePage({ searchParams }: PageProps<"/compare">) {
  return (
    <div className="container-page pt-5 pb-14 sm:pt-8">
      <Suspense fallback={<div className="h-96 animate-pulse bg-sand" aria-hidden />}>
        <CompareSync />
        <Compare searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Compare({ searchParams }: { searchParams: PageProps<"/compare">["searchParams"] }) {
  const raw = await searchParams;
  const loc = parseLocation(raw);
  const productIds = parseIds(raw.products);
  const artisanIds = parseIds(raw.artisans);
  const tab = raw.tab === "artisans" || (raw.tab !== "products" && artisanIds.length > productIds.length) ? "artisans" : "products";
  const point = await resolvePoint(loc);

  const tabHref = (t: string) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(raw)) if (typeof v === "string") p.set(k, v);
    p.set("tab", t);
    return `/compare?${p}`;
  };

  return (
    <>
      <h1 className="flex items-center gap-2 font-display text-2xl font-bold sm:text-3xl">
        <Scale className="h-6 w-6 text-brand-600" /> Compare
      </h1>
      <p className="mt-1 text-sm text-stone-500">
        {point ? "Distances are from your area." : "Set your area to see distances."} Tap <span className="font-semibold text-ink">+ Compare</span> on any material or artisan to add it (up to 4 each).
      </p>
      <div role="tablist" className="mt-5 flex gap-1 border-b border-line">
        {([["products", "Materials", productIds.length], ["artisans", "Artisans", artisanIds.length]] as const).map(([t, label, n]) => (
          <Link
            key={t}
            role="tab"
            aria-selected={tab === t}
            href={tabHref(t)}
            replace
            scroll={false}
            className={cx("-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold", tab === t ? "border-brand-600 text-ink" : "border-transparent text-stone-500 hover:text-ink")}
          >
            {label} <span className="text-stone-400">{n}</span>
          </Link>
        ))}
      </div>
      <div className="mt-5">
        {tab === "products" ? (
          <ProductsTable items={await compareProducts(productIds, point)} loc={loc} />
        ) : (
          <ArtisansTable items={await compareArtisans(artisanIds, point)} loc={loc} />
        )}
      </div>
    </>
  );
}

/* ── Table frame ── */

type Row = { label: string; cells: ReactNode[]; best?: Set<number> };

function Table({ head, rows, actions }: { head: ReactNode[]; rows: Row[]; actions: ReactNode[] }) {
  const cols = `minmax(6.5rem, 9rem) repeat(${head.length}, minmax(9.5rem, 1fr))`;
  const cell = "border-b border-line px-3 py-2.5 text-[13px]";
  const label = "sticky left-0 z-10 bg-white border-b border-r border-line px-3 py-2.5 text-[12px] font-medium text-stone-500";
  return (
    <div className="no-scrollbar -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <div className="grid min-w-max border-t border-line sm:min-w-0" style={{ gridTemplateColumns: cols }}>
        <div className={cx(label, "py-3")} />
        {head.map((h, i) => <div key={i} className={cx(cell, "relative py-3")}>{h}</div>)}
        {rows.map((r) => (
          <Row key={r.label} r={r} cell={cell} label={label} />
        ))}
        <div className={label} />
        {actions.map((a, i) => <div key={i} className={cell}>{a}</div>)}
      </div>
    </div>
  );
}

function Row({ r, cell, label }: { r: Row; cell: string; label: string }) {
  return (
    <>
      <div className={label}>{r.label}</div>
      {r.cells.map((c, i) => (
        <div key={i} className={cx(cell, r.best?.has(i) && "bg-emerald-50/70 font-semibold text-emerald-900")}>
          {c}
          {r.best?.has(i) && <span className="ml-1 text-[10px] font-bold tracking-wide text-emerald-700 uppercase">Best</span>}
        </div>
      ))}
    </>
  );
}

/** Indexes of the lowest (or highest) value; none when fewer than two values to compare or all equal. */
function bestOf(values: (number | null)[], mode: "min" | "max"): Set<number> {
  const known = values.filter((v): v is number => v != null);
  if (known.length < 2) return new Set();
  const target = mode === "min" ? Math.min(...known) : Math.max(...known);
  if (known.every((v) => v === target)) return new Set();
  return new Set(values.flatMap((v, i) => (v === target ? [i] : [])));
}

const dash = <span className="text-stone-400">—</span>;

function Empty({ what, href, have }: { what: string; href: string; have: number }) {
  return (
    <div className="border border-dashed border-line p-8 text-center">
      <Scale className="mx-auto h-8 w-8 text-stone-300" />
      <p className="mt-3 font-semibold">{have === 1 ? `Add one more ${what.replace(/s$/, "")} to compare` : `Nothing to compare yet`}</p>
      <p className="mt-1 text-sm text-stone-500">Tap <span className="font-semibold">+ Compare</span> on two to four {what}, then come back here.</p>
      <Link href={href} className="btn mt-4 h-10 px-5 text-sm">Browse {what}</Link>
    </div>
  );
}

/* ── Materials ── */

function ProductsTable({ items, loc }: { items: CompareProduct[]; loc: SearchLocation }) {
  if (items.length < 2) return <Empty what="materials" href={searchHref({ ...loc })} have={items.length} />;
  const units = new Set(items.map((p) => p.unit));
  const sameUnit = units.size === 1;
  const prices = items.map((p) => p.priceKobo);
  const cheapest = sameUnit ? Math.min(...prices.filter((v): v is number => v != null)) : null;

  const rows: Row[] = [
    {
      label: sameUnit ? `Price per ${UNITS[items[0].unit].per}` : "Price",
      cells: items.map((p) =>
        p.priceKobo == null ? <span className="text-red-700">Out of stock</span> : (
          <span className="font-display text-base font-bold">{formatKobo(p.priceKobo)}<span className="text-[11px] font-normal text-stone-500"> /{UNITS[p.unit].per}</span></span>
        ),
      ),
      best: sameUnit ? bestOf(prices, "min") : undefined,
    },
    ...(sameUnit && cheapest != null && Number.isFinite(cheapest)
      ? [{
          label: "Vs cheapest",
          cells: items.map((p) =>
            p.priceKobo == null ? dash : p.priceKobo === cheapest ? <span className="text-emerald-700">Cheapest</span> : (
              <span className="text-red-700">+{formatKobo(p.priceKobo - cheapest)} <span className="text-stone-500">({Math.round(((p.priceKobo - cheapest) / cheapest) * 100)}% more)</span></span>
            ),
          ),
        }]
      : []),
    {
      label: "Nearest store",
      cells: items.map((p) => (p.nearestStore ? <>{p.nearestStore}{p.distanceKm != null && <span className="block text-[12px] text-stone-500">{formatDistance(p.distanceKm)} away</span>}</> : dash)),
      best: bestOf(items.map((p) => p.distanceKm), "min"),
    },
    { label: "Delivery", cells: items.map((p) => (p.delivers ? <span className="inline-flex items-center gap-1"><Truck className="h-3.5 w-3.5 text-brand-600" /> Available</span> : "Pickup only")) },
    { label: "Stores in stock", cells: items.map((p) => p.storesInStock || "None"), best: bestOf(items.map((p) => p.storesInStock), "max") },
    {
      label: "Seller",
      cells: items.map((p) => <span className="inline-flex items-center gap-1">{p.vendorName}{p.vendorVerified && <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-label="Verified" />}</span>),
    },
    {
      label: "Seller rating",
      cells: items.map((p) => (p.ratingCount ? <span className="inline-flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" /> {p.ratingAvg?.toFixed(1)} <span className="text-stone-500">({p.ratingCount})</span></span> : <span className="text-stone-400">No reviews</span>)),
      best: bestOf(items.map((p) => (p.ratingCount ? p.ratingAvg : null)), "max"),
    },
    { label: "Brand", cells: items.map((p) => p.brand ?? dash) },
    { label: "Category", cells: items.map((p) => p.category) },
  ];

  return (
    <>
      {!sameUnit && (
        <p className="mb-3 border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] text-amber-900">
          These are sold in different units ({[...units].map((u) => UNITS[u].per).join(", ")}), so prices aren&apos;t directly comparable.
        </p>
      )}
      <Table
        head={items.map((p) => (
          <>
            <RemoveColumn kind="products" id={p.id} name={p.name} />
            <div className="relative aspect-[4/3] w-full overflow-hidden bg-sand">
              {p.imageKey ? (
                // eslint-disable-next-line @next/next/no-img-element -- R2 CDN
                <img src={publicUrl(p.imageKey)} alt="" className="h-full w-full object-cover" />
              ) : (
                <Package className="absolute inset-0 m-auto h-8 w-8 text-stone-300" strokeWidth={1.3} />
              )}
            </div>
            <Link href={locationHref(`/products/${p.id}`, loc)} className="mt-2 line-clamp-2 text-[13px] leading-snug font-semibold hover:text-brand-700">{p.name}</Link>
          </>
        ))}
        rows={rows}
        actions={items.map((p) => <Link key={p.id} href={locationHref(`/products/${p.id}`, loc)} className="btn-dark btn-sm w-full justify-center">Where to buy</Link>)}
      />
    </>
  );
}

/* ── Artisans ── */

const RATE_LABEL: Record<string, string> = { DAILY: "per day", PER_JOB: "per job", NEGOTIABLE: "Negotiable" };

function ArtisansTable({ items, loc }: { items: CompareArtisan[]; loc: SearchLocation }) {
  if (items.length < 2) return <Empty what="artisans" href={artisanSearchHref({ ...loc })} have={items.length} />;
  const rateTypes = new Set(items.filter((a) => a.rateKobo != null && a.rateType !== "NEGOTIABLE").map((a) => a.rateType));
  const sameRate = rateTypes.size === 1;

  const rows: Row[] = [
    {
      label: "Starting rate",
      cells: items.map((a) => {
        const r = rateParts(a.rateType as RateType, a.rateKobo);
        return r ? <span className="font-display text-base font-bold">{r.amount}<span className="text-[11px] font-normal text-stone-500"> {r.per}</span></span> : "Negotiable";
      }),
      best: sameRate ? bestOf(items.map((a) => (a.rateType !== "NEGOTIABLE" ? a.rateKobo : null)), "min") : undefined,
    },
    {
      label: "Rating",
      cells: items.map((a) => (a.ratingCount ? <span className="inline-flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" /> {a.ratingAvg?.toFixed(1)} <span className="text-stone-500">({a.ratingCount})</span></span> : <span className="text-stone-400">No reviews</span>)),
      best: bestOf(items.map((a) => (a.ratingCount ? a.ratingAvg : null)), "max"),
    },
    {
      label: "Jobs done here",
      cells: items.map((a) => <span className="inline-flex items-center gap-1"><CalendarCheck className="h-3.5 w-3.5 text-stone-400" /> {a.completedJobs}</span>),
      best: bestOf(items.map((a) => a.completedJobs), "max"),
    },
    { label: "Experience", cells: items.map((a) => (a.yearsExperience != null ? `${a.yearsExperience} yrs` : dash)), best: bestOf(items.map((a) => a.yearsExperience), "max") },
    {
      label: "Distance",
      cells: items.map((a) => (a.distanceKm != null ? <>{a.distanceKm} km{a.distanceKm > a.serviceRadiusKm && <span className="block text-[12px] text-amber-700">Outside their {a.serviceRadiusKm} km area</span>}</> : dash)),
      best: bestOf(items.map((a) => a.distanceKm), "min"),
    },
    { label: "Verified", cells: items.map((a) => (a.verified ? <span className="inline-flex items-center gap-1 text-emerald-700"><BadgeCheck className="h-3.5 w-3.5" /> Yes</span> : "Not yet")) },
    { label: "Available", cells: items.map((a) => (a.available ? "Taking jobs" : <span className="text-stone-500">Busy</span>)) },
    { label: "Portfolio", cells: items.map((a) => (a.portfolioCount ? `${a.portfolioCount} project${a.portfolioCount === 1 ? "" : "s"}` : dash)) },
    { label: "Skills", cells: items.map((a) => [a.trade, ...a.skills.filter((s) => s !== a.trade)].join(", ")) },
    { label: "Based in", cells: items.map((a) => a.area ?? dash) },
  ];

  return (
    <>
      {rateTypes.size > 1 && (
        <p className="mb-3 border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] text-amber-900">
          Some charge {[...rateTypes].map((t) => RATE_LABEL[t]).join(", others ")}, so rates aren&apos;t directly comparable. Ask each for a quote for your job.
        </p>
      )}
      <Table
        head={items.map((a) => (
          <>
            <RemoveColumn kind="artisans" id={a.id} name={a.fullName} />
            <Avatar name={a.fullName} src={a.avatarKey ? publicUrl(a.avatarKey) : null} size="md" />
            <Link href={locationHref(`/artisans/${a.id}`, loc)} className="mt-2 block truncate pr-6 text-[13px] font-semibold hover:text-brand-700">{a.fullName}</Link>
            <p className="truncate text-[12px] font-medium text-brand-700">{a.trade}</p>
          </>
        ))}
        rows={rows}
        actions={items.map((a) => (
          <div key={a.id} className="flex flex-col gap-1.5">
            <Link href={`/book/${a.userId}`} className="btn btn-sm w-full justify-center">Book</Link>
            <Link href={locationHref(`/artisans/${a.id}`, loc)} className="btn-outline btn-sm w-full justify-center">Profile</Link>
          </div>
        ))}
      />
    </>
  );
}
