import Link from "next/link";
import { BadgeCheck, Truck } from "lucide-react";
import { formatDistance } from "@/lib/contact";
import { formatKobo } from "@/lib/money";
import { locationHref, type SearchLocation } from "@/lib/search-params";
import { UNITS, type Unit } from "@/lib/units";
import type { LatLng } from "@/server/db/geo";
import { OFFER_RADIUS_KM, priceOffers } from "@/server/compare";
import { CompareToggle } from "./compare-toggle";
import { cx } from "./ui";

/** "Compare prices": this product against similar items (same category and unit) from every seller, cheapest first. */
export async function PriceOffers({ productId, category, unit, point, loc }: {
  productId: string; category: string; unit: Unit; point: LatLng | null; loc: SearchLocation;
}) {
  const offers = await priceOffers(productId, point);
  const others = offers.filter((o) => o.id !== productId);
  const per = UNITS[unit].per;
  const scope = point ? `within ${OFFER_RADIUS_KM} km` : "across Nigeria";
  if (!others.length) {
    return (
      <section className="mt-12">
        <h2 className="font-display text-2xl font-bold">Compare prices</h2>
        <p className="mt-2 text-sm text-stone-500">No other seller has {category.toLowerCase()} per {per} in stock {scope} yet.</p>
      </section>
    );
  }
  const cheapest = offers[0].priceKobo;
  const mine = offers.find((o) => o.id === productId);
  return (
    <section className="mt-12">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="font-display text-2xl font-bold">Compare prices</h2>
          <p className="mt-1 text-sm text-stone-500">{category} per {per}, in stock {scope}, cheapest first.</p>
        </div>
        {mine && (
          <p className={cx("text-sm font-semibold", mine.priceKobo === cheapest ? "text-emerald-700" : "text-amber-700")}>
            {mine.priceKobo === cheapest ? "This is the lowest price here" : `${formatKobo(mine.priceKobo - cheapest)} more than the cheapest`}
          </p>
        )}
      </div>
      <ol className="mt-4 divide-y divide-line border-y border-line">
        {offers.map((o, i) => {
          const current = o.id === productId;
          return (
            <li key={o.id} className={cx("flex items-center gap-3 py-3", current && "bg-brand-50/60 -mx-3 px-3")}>
              <span className={cx("w-5 shrink-0 text-center text-[13px] font-bold", i === 0 ? "text-emerald-700" : "text-stone-400")}>{i + 1}</span>
              <div className="min-w-0 flex-1">
                {current ? (
                  <p className="truncate text-sm font-semibold">{o.name} <span className="text-[11px] font-bold tracking-wide text-brand-700 uppercase">This item</span></p>
                ) : (
                  <Link href={locationHref(`/products/${o.id}`, loc)} className="block truncate text-sm font-semibold hover:text-brand-700">{o.name}</Link>
                )}
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[12px] text-stone-500">
                  <span className="inline-flex items-center gap-1">{o.vendorName}{o.vendorVerified && <BadgeCheck className="h-3.5 w-3.5 text-emerald-600" />}</span>
                  {o.distanceKm != null && <span>· {formatDistance(o.distanceKm)}</span>}
                  {o.delivers && <span className="inline-flex items-center gap-0.5 text-brand-700">· <Truck className="h-3 w-3" /> Delivers</span>}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className="font-display text-base font-bold">{formatKobo(o.priceKobo)}<span className="text-[11px] font-normal text-stone-500"> /{per}</span></p>
                {i === 0 ? <p className="text-[11px] font-semibold text-emerald-700">Cheapest</p> : <p className="text-[11px] text-stone-500">+{formatKobo(o.priceKobo - cheapest)}</p>}
              </div>
              <CompareToggle kind="products" id={o.id} className="hidden shrink-0 sm:inline-flex" />
            </li>
          );
        })}
      </ol>
    </section>
  );
}
