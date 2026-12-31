import Link from "next/link";
import type { ReactNode } from "react";
import { BadgeCheck, MapPin, Package, Store, Truck } from "lucide-react";
import { initials } from "@/lib/format";
import { formatKobo } from "@/lib/money";
import { rateParts, type RateType } from "@/lib/rates";
import { UNITS, type Unit } from "@/lib/units";
import { publicUrl } from "@/server/storage/r2";
import type { CompareKind } from "./compare-store";
import { CompareToggle } from "./compare-toggle";
import { RatingBadge } from "./stars";
import { cx, tone } from "./ui";

/** Responsive marketplace grid: 2 columns on phones up to 4 on desktop. */
export function ListingGrid({ children, layout = "grid" }: { children: ReactNode; layout?: "grid" | "row" }) {
  if (layout === "row") {
    // Swipeable shelf: never leaves a lonely card on its own row.
    return (
      <ul
        className={cx(
          "no-scrollbar -mx-4 flex snap-x snap-mandatory gap-2 overflow-x-auto scroll-px-4 px-4 pb-2 sm:-mx-6 sm:scroll-px-6 sm:gap-3 sm:px-6 lg:mx-0 lg:scroll-px-0 lg:px-0",
          "[&>li]:w-[46%] [&>li]:shrink-0 [&>li]:snap-start sm:[&>li]:w-[31%] lg:[&>li]:w-[calc((100%-2.25rem)/4)]",
        )}
      >
        {children}
      </ul>
    );
  }
  return <ul className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-3 lg:grid-cols-4">{children}</ul>;
}

export function ListingSkeleton({ count = 8 }: { count?: number }) {
  return (
    <ListingGrid>
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className="overflow-hidden border border-line bg-white">
          <div className="aspect-[4/3] animate-pulse bg-sand-deep" />
          <div className="space-y-2 p-2.5 sm:p-3">
            <div className="h-4 w-3/4 animate-pulse rounded bg-sand-deep" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-sand-deep" />
            <div className="h-5 w-1/3 animate-pulse rounded bg-sand-deep" />
          </div>
        </li>
      ))}
    </ListingGrid>
  );
}

const img = (key: string | null | undefined) => (key ? publicUrl(key) : null);

/** Image area: photo if we have one, else a name-tinted placeholder with initials. */
function Media({
  photo,
  name,
  square = false,
  children,
}: {
  photo: string | null;
  name: string;
  square?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className={cx("relative overflow-hidden", square ? "aspect-square" : "aspect-[4/3]", !photo && tone())}>
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- R2 CDN
        <img src={photo} alt="" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]" />
      ) : (
        <>
          <span className="font-display absolute inset-0 flex items-center justify-center text-3xl font-bold text-white/95 drop-shadow-sm transition duration-500 group-hover:scale-110 sm:text-4xl">
            {initials(name)}
          </span>
        </>
      )}
      {children}
    </div>
  );
}

const Pill = ({ children, className }: { children: ReactNode; className?: string }) => (
  <span className={cx("inline-flex items-center gap-1 bg-white/95 px-1.5 py-0.5 text-[10px] font-semibold text-ink shadow-sm backdrop-blur", className)}>
    {children}
  </span>
);

const Verified = () => (
  <Pill className="text-emerald-700">
    <BadgeCheck className="h-3 w-3" strokeWidth={2.4} /> Verified
  </Pill>
);

/** Name with the star rating on the right (when there are reviews). */
const NameRow = ({ name, avg, count }: { name: string; avg?: number | null; count?: number }) => (
  <div className="flex items-center justify-between gap-1.5">
    <p className="truncate text-sm font-semibold">{name}</p>
    <RatingBadge avg={avg ?? null} count={count ?? 0} className="shrink-0" />
  </div>
);

/** Puts the Compare tick on the bottom-left of a card's photo, as a sibling of the link (no button inside <a>). */
const CompareSlot = ({ shape, kind, id }: { shape: string; kind: CompareKind; id: string }) => (
  <div className={cx("pointer-events-none absolute inset-x-0 top-0", shape)}>
    <CompareToggle kind={kind} id={id} className="pointer-events-auto absolute bottom-2 left-2" />
  </div>
);

/* ───────── Artisans ───────── */

export type ArtisanTileData = {
  ratingAvg?: number | null;
  ratingCount?: number;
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
  distanceKm?: number | null;
};

export function ArtisanTile({ a, href }: { a: ArtisanTileData; href: string }) {
  const price = rateParts(a.rateType as RateType, a.rateKobo);
  const photo = img(a.coverKey) ?? img(a.avatarKey);
  return (
    <li className="relative">
      <Link href={href} className="group tile flex h-full flex-col overflow-hidden">
        <Media photo={photo} name={a.fullName}>
          <div className="absolute inset-x-2 top-2 flex items-start justify-between gap-1">
            {a.verified ? <Verified /> : <span />}
            {a.distanceKm != null && <Pill>{a.distanceKm} km</Pill>}
          </div>
        </Media>
        <div className="flex flex-1 flex-col p-2.5 sm:p-3">
          <NameRow name={a.fullName} avg={a.ratingAvg} count={a.ratingCount} />
          <p className="truncate text-xs">
            <span className="font-medium text-brand-700">{a.trade}</span>
            {a.yearsExperience != null && <span className="text-stone-400"> · {a.yearsExperience} yrs</span>}
          </p>
          {a.area && (
            <p className="mt-1 flex items-center gap-1 truncate text-[11px] text-stone-500">
              <MapPin className="h-3 w-3 shrink-0" /> <span className="truncate">{a.area}</span>
            </p>
          )}
          <div className="mt-auto pt-2">
            {price ? (
              <p>
                <span className="font-display text-[15px] font-bold sm:text-base">{price.amount}</span>
                <span className="text-[11px] text-stone-500"> {price.per}</span>
              </p>
            ) : (
              <p className="text-[13px] font-semibold">Negotiable</p>
            )}
          </div>
        </div>
      </Link>
      <CompareSlot shape="aspect-[4/3]" kind="artisans" id={a.id} />
    </li>
  );
}

/* ───────── Contractors ───────── */

export type ContractorTileData = {
  ratingAvg?: number | null;
  ratingCount?: number;
  id: string;
  companyName: string;
  logoKey: string | null;
  coverKey: string | null;
  services: string[];
  states: string[];
  yearsExperience: number | null;
  verified: boolean;
  distanceKm?: number | null;
};

export function ContractorTile({ c, href }: { c: ContractorTileData; href: string }) {
  const photo = img(c.coverKey) ?? img(c.logoKey);
  return (
    <li>
      <Link href={href} className="group tile flex h-full flex-col overflow-hidden">
        <Media photo={photo} name={c.companyName}>
          <div className="absolute inset-x-2 top-2 flex items-start justify-between gap-1">
            {c.verified ? <Verified /> : <span />}
            {c.distanceKm != null && <Pill>{c.distanceKm} km</Pill>}
          </div>
        </Media>
        <div className="flex flex-1 flex-col p-2.5 sm:p-3">
          <NameRow name={c.companyName} avg={c.ratingAvg} count={c.ratingCount} />
          <p className="truncate text-xs font-medium text-brand-700">{c.services.slice(0, 2).join(" · ") || "Building"}</p>
          <p className="mt-1 flex items-center gap-1 truncate text-[11px] text-stone-500">
            <MapPin className="h-3 w-3 shrink-0" />
            <span className="truncate">{c.states.length > 2 ? `${c.states.length} states` : c.states.join(", ")}</span>
          </p>
          <div className="mt-auto flex items-baseline justify-between gap-2 pt-2 text-[11px] text-stone-500">
            <span>{c.services.length} service{c.services.length === 1 ? "" : "s"}</span>
            {c.yearsExperience != null && <span>{c.yearsExperience} yrs</span>}
          </div>
        </div>
      </Link>
    </li>
  );
}

/* ───────── Products ───────── */

export type ProductTileData = {
  productId: string;
  name: string;
  imageKey: string | null;
  unit: Unit;
  priceKobo: number;
  vendorName: string;
  vendorVerified: boolean;
  offersDelivery: boolean;
  distanceKm?: number | null;
  place?: string | null; // "Ajah" or "Eti-Osa, Lagos"
  moreStores?: number;
};

export function ProductTile({ p, href }: { p: ProductTileData; href: string }) {
  const photo = img(p.imageKey);
  return (
    <li className="relative">
      <Link href={href} className="group tile flex h-full flex-col overflow-hidden">
        <div className="relative aspect-square overflow-hidden bg-ink">
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element -- R2 CDN
            <img src={photo} alt="" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]" />
          ) : (
            <Package className="absolute inset-0 m-auto h-10 w-10 text-stone-500 transition duration-500 group-hover:scale-110" strokeWidth={1.3} />
          )}
          <div className="absolute inset-x-2 top-2 flex items-start justify-between gap-1">
            {p.offersDelivery ? <Pill><Truck className="h-3 w-3 text-brand-600" /> Delivery</Pill> : <span />}
            {p.distanceKm != null && <Pill>{p.distanceKm < 1 ? "<1" : Math.round(p.distanceKm)} km</Pill>}
          </div>
        </div>
        <div className="flex flex-1 flex-col p-2.5 sm:p-3">
          <p>
            <span className="font-display text-[15px] font-bold sm:text-base">{formatKobo(p.priceKobo)}</span>
            <span className="text-[11px] text-stone-500"> /{UNITS[p.unit].per}</span>
          </p>
          <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug font-medium">{p.name}</p>
          <p className="mt-auto flex items-center gap-1 truncate pt-1.5 text-[11px] text-stone-500">
            {p.vendorVerified && <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />}
            <span className="truncate">{p.vendorName}{p.place ? ` · ${p.place}` : ""}</span>
          </p>
          {!!p.moreStores && <p className="text-[11px] font-medium text-brand-700">+{p.moreStores} more nearby</p>}
        </div>
      </Link>
      <CompareSlot shape="aspect-square" kind="products" id={p.productId} />
    </li>
  );
}

/* ───────── Vendors ───────── */

export type VendorTileData = {
  ratingAvg?: number | null;
  ratingCount?: number;
  id: string;
  businessName: string;
  logoKey: string | null;
  businessType: "RETAILER" | "WHOLESALER" | "MANUFACTURER";
  verified: boolean;
  area: string | null;
  categories: string[];
  imageKey: string | null;
  productCount: number;
  storeCount: number;
  offersDelivery: boolean;
};

const VENDOR_TYPE = { RETAILER: "Retailer", WHOLESALER: "Wholesaler", MANUFACTURER: "Manufacturer" } as const;

export function VendorTile({ v, href }: { v: VendorTileData; href: string }) {
  const logo = img(v.logoKey);
  return (
    <li>
      <Link href={href} className="group tile flex h-full flex-col overflow-hidden">
        <Media photo={img(v.imageKey) ?? logo} name={v.businessName}>
          <div className="absolute inset-x-2 top-2 flex items-start justify-between gap-1">
            {v.verified ? <Verified /> : <span />}
            {v.offersDelivery && <Pill><Truck className="h-3 w-3 text-brand-600" /> Delivery</Pill>}
          </div>
        </Media>
        <div className="flex flex-1 flex-col p-2.5 sm:p-3">
          <NameRow name={v.businessName} avg={v.ratingAvg} count={v.ratingCount} />
          <p className="truncate text-xs">
            <span className="font-medium text-brand-700">{v.categories.join(" · ") || "Building materials"}</span>
          </p>
          {v.area && (
            <p className="mt-1 flex items-center gap-1 truncate text-[11px] text-stone-500">
              <MapPin className="h-3 w-3 shrink-0" /> <span className="truncate">{v.area}</span>
            </p>
          )}
          <div className="mt-auto flex items-center justify-between gap-2 pt-2 text-[11px] text-stone-500">
            <span className="inline-flex items-center gap-1 font-semibold whitespace-nowrap text-ink">
              <Store className="h-3 w-3 shrink-0 text-brand-600" />
              {v.productCount} product{v.productCount === 1 ? "" : "s"}
            </span>
            <span className="truncate">{VENDOR_TYPE[v.businessType]}</span>
          </div>
        </div>
      </Link>
    </li>
  );
}
